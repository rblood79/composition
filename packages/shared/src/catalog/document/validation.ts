import {
  API_CREDENTIALS,
  apiServerAddressProblem,
  isApiServerKey,
  type ApiCredentials,
} from "../../collections/apiServerAddress";
import { ADAPTIVE_ACCENT_V1 } from "@composition/rendering/primitives/accentPresets";
import { readBusinessAction } from "../../collections/businessAction";
import { isAppliedThemePalette } from "../../theme/appliedThemePalette";
import { isThemeColorModel } from "../../types/catalog-style.types";
import {
  DEFAULT_DESIGN_SYSTEM_ID,
  DESIGN_SYSTEM_ID_PATTERN,
  RESERVED_DESIGN_SYSTEM_IDS,
} from "../designSystem/defaultId";
import { catalogPropValueFits, scalarFitsType } from "./valueType";
import {
  catalogFilterDoConditionFits,
  catalogFilterPresetsFit,
  catalogFilterQueryFits,
} from "./filterQuery";
import {
  catalogLabeledValueFits,
  catalogLabeledFormatFits,
} from "./labeledValue";
import { isNormalRichText, isTextRunMarkKey } from "./textRuns";
import {
  CATALOG_FORMAT,
  CATALOG_SCHEMA_VERSION,
  LIBRARY_CONTRACT_VERSION,
  NEUTRAL_PRESETS,
  type CatalogDocument,
  type CatalogEntry,
  type CollectionEntry,
  type RichText,
  CATALOG_PRESENT_WHEN,
  CATALOG_STATE_KEYS,
  CATALOG_TOAST_PLACEMENTS,
  CATALOG_TOAST_VARIANTS,
  CATALOG_COLLECTION_ROW_LIMIT,
  COMPONENT_PROPERTY_KINDS,
  type CatalogStateKey,
  type CatalogToastPlacement,
  type CatalogToastVariant,
  type CatalogPresentWhen,
  DISPLAY_STATE_NAMES,
  type DisplayStateName,
  type EntryKind,
  type InstanceAddress,
  type LayoutField,
  type LibraryDefinition,
  type LibraryTemplateNode,
  type LibraryToken,
  type TokenType,
  type ValueType,
  VIEW_AGGREGATE_FNS,
  CATALOG_ROLLUP_FNS,
  CATALOG_LIMIT_PARTS,
  CATALOG_LIMIT_LEVELS,
  VIEW_COMPARISONS,
  type ViewAggregateFn,
  type VisualField,
} from "./types";
import { CATALOG_DERIVED_VARIANT_PROPS } from "./derivedVariantProps";
import { catalogCalendarDurationFits } from "./valueType";
import { isDateValueText } from "../../state/dateValue";
import { catalogNumberFormatFits } from "./numberFormatValue";
import { fieldMeaningProblem, fieldTypeCannotName } from "./fieldMeaningValues";
import { catalogNumberRangeFits } from "./numberRangeValue";
import { catalogValidationRulesFit } from "./validationRules";
import { catalogChartLayersFit } from "./chartLayersValue";
import { catalogUnavailableDatesFit } from "./unavailableDates";
import { catalogDateRangeFits } from "./dateRangeValue";
import {
  PAGES_SYSTEM_COLLECTION_ID,
  pagesSystemEntryProblem,
} from "./pagesSystem";
import type { ComputedSchemaField } from "../../collections/formula/compute";
import { formulaRuntimeSync } from "../../collections/formula/engine";
import { HIERARCHY_KINDS } from "../../collections/fieldReference";
import { encodingProblem } from "../../collections/intake/encodingKinds";

export class CatalogValidationError extends Error {
  constructor(
    readonly code: string,
    message: string,
    /** What a notice names (a refusal's field · units — ADR-347), apart from the message text. */
    readonly params?: Readonly<Record<string, string>>,
  ) {
    super(message);
    this.name = "CatalogValidationError";
  }
}

const entryKinds = new Set<EntryKind>([
  "project",
  "page",
  "definition",
  "definitionOverride",
  "node",
  "theme",
  "designSystem",
  "token",
  "stateVariable",
  "interaction",
  "asset",
  "view",
  "collection",
  "endpoint",
  "apiServer",
  "projectVariable",
]);
/** ADR-286 — a data entry keeps its data reference id. */
const DATA_ENTRY_PREFIX: Partial<Record<EntryKind, string>> = {
  collection: "data:collection:",
  endpoint: "data:endpoint:",
  apiServer: "data:apiServer:",
  projectVariable: "data:variable:",
};
const visualFields = new Set<VisualField>([
  "color",
  "backgroundColor",
  "borderColor",
  "fill",
  "opacity",
  "fontSize",
  "lineHeight",
  "fontWeight",
  "width",
  "height",
  "overflow",
  "radius",
  "gap",
  "padding",
  "borderWidth",
  "borderStyle",
  "fillAlpha",
  "minHeight",
  "thumbSize",
  "indentPerLevel",
  "iconGap",
  "iconSize",
  "paddingX",
  "paddingY",
  "minWidth",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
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
  "boxShadow",
  "filter",
  "transform",
  "zIndex",
  "aspectRatio",
  "backgroundImage",
  "backgroundSize",
  "radiusTopLeft",
  "radiusTopRight",
  "radiusBottomRight",
  "radiusBottomLeft",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
]);
/** Finite CSS keyword sets of the Phase 4a text keys (the Style panel's choices). */
const visualChoices: Readonly<Record<string, readonly string[]>> = {
  fontStyle: ["normal", "italic", "oblique"],
  textAlign: ["left", "center", "right", "justify", "start", "end"],
  textTransform: ["none", "uppercase", "lowercase", "capitalize"],
  textDecoration: ["none", "underline", "line-through", "overline"],
  whiteSpace: [
    "normal",
    "nowrap",
    "pre",
    "pre-wrap",
    "pre-line",
    "break-spaces",
  ],
  wordBreak: ["normal", "break-all", "keep-all", "break-word"],
  overflowWrap: ["normal", "break-word", "anywhere"],
  textOverflow: ["clip", "ellipsis"],
};
/** Phase 4a keys whose value is CSS text (no finite typed form). */
const visualCssTextKeys = new Set([
  "fontFamily",
  "boxShadow",
  "filter",
  "transform",
  "backgroundImage",
  "backgroundSize",
]);
/** Phase 4a keys whose value is a number (px or unitless). */
const visualNumberKeys = new Set([
  "letterSpacing",
  "zIndex",
  "radiusTopLeft",
  "radiusTopRight",
  "radiusBottomRight",
  "radiusBottomLeft",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
]);
const keyword =
  (...choices: string[]) =>
  (value: string): boolean =>
    choices.includes(value);
const cssLength = (value: string, negative = false): boolean =>
  (negative ? /^-?\d+(?:\.\d+)?px$/ : /^\d+(?:\.\d+)?px$/).test(value) ||
  value === "0";
const flexFactor = (value: string): boolean => /^\d+(?:\.\d+)?$/.test(value);
const gridLine = (value: string): boolean =>
  value === "auto" || /^-?\d+$/.test(value) || /^span \d+$/.test(value);
/** Track list tokens: lengths, `fr`, `%`, keywords and `repeat()`/`minmax()` groups. */
const gridTracks = (value: string): boolean =>
  /^[\w.%(), -]+$/.test(value) && value.trim() !== "";
/** `min(<length>, <length>)` of two px · % lengths (S2 SelectBox `min(100%, 480px)`). */
const MIN_OF_TWO_LENGTHS =
  /^min\(\s*\d+(?:\.\d+)?(?:px|%)\s*,\s*\d+(?:\.\d+)?(?:px|%)\s*\)$/;
const alignKeywords = [
  "flex-start",
  "flex-end",
  "center",
  "stretch",
  "baseline",
  "start",
  "end",
];
const layoutValueChoices: Readonly<
  Record<LayoutField, (value: string) => boolean>
> = {
  display: keyword(
    "block",
    "flex",
    "inline-flex",
    "inline",
    "grid",
    "inline-block",
    // ADR-256 Phase 6g: no box of its own (RAC Autocomplete — engine CSS-DISPLAY-3 §2.5).
    "contents",
    "none",
  ),
  flexDirection: keyword("row", "column", "row-reverse", "column-reverse"),
  alignItems: keyword(...alignKeywords),
  justifyContent: keyword(
    "flex-start",
    "flex-end",
    "center",
    "space-between",
    "space-around",
    "space-evenly",
    "start",
    "end",
  ),
  flexWrap: keyword("nowrap", "wrap", "wrap-reverse"),
  // ADR-275 Phase 6 · 7 (사용자 결정 5 · 6, 2026-10-20 — ADR-267 결정 1 · 2): a node sticks in its
  // scroll container at its insets (sticky), or is placed in the page viewport (fixed).
  position: keyword("static", "relative", "absolute", "sticky", "fixed"),
  insetLeft: (value) =>
    cssLength(value, true) || /^-?\d+(?:\.\d+)?%$/.test(value),
  insetTop: (value) =>
    cssLength(value, true) || /^-?\d+(?:\.\d+)?%$/.test(value),
  insetRight: (value) =>
    cssLength(value, true) || /^-?\d+(?:\.\d+)?%$/.test(value),
  insetBottom: (value) =>
    cssLength(value, true) || /^-?\d+(?:\.\d+)?%$/.test(value),
  flexGrow: flexFactor,
  flexShrink: flexFactor,
  flexBasis: (value) =>
    value === "auto" || cssLength(value) || /^\d+(?:\.\d+)?%$/.test(value),
  // ADR-275: `unsafe center` = the Position section's Center (an absolute box stays centered when
  // it is wider than its parent — css-align-3 overflow alignment).
  alignSelf: keyword("auto", "unsafe center", ...alignKeywords),
  justifySelf: keyword("auto", "unsafe center", ...alignKeywords),
  gridColumnStart: gridLine,
  gridColumnEnd: gridLine,
  gridRowStart: gridLine,
  gridRowEnd: gridLine,
  rowGap: (value) => cssLength(value),
  columnGap: (value) => cssLength(value),
  marginTop: (value) => value === "auto" || cssLength(value, true),
  marginRight: (value) => value === "auto" || cssLength(value, true),
  marginBottom: (value) => value === "auto" || cssLength(value, true),
  marginLeft: (value) => value === "auto" || cssLength(value, true),
  verticalAlign: keyword("baseline", "top", "middle", "bottom"),
  contain: keyword("none", "inline-size"),
  containIntrinsicWidth: (value) => /^(?:0|\d+(?:\.\d+)?px)$/.test(value),
  gridTemplateColumns: gridTracks,
  gridTemplateRows: gridTracks,
  gridAutoRows: gridTracks,
  gridTemplateAreas: (value) => /^("[\w. ]+"\s*)+$/.test(value.trim()),
  order: (value) => /^-?\d+$/.test(value),
  // (S2 Modal: at most 90vw · 90% — viewport units the engine resolves. S2 SelectBox: `min(100%, 480px)`
  //  — the smaller of two px · % lengths, which the engine resolves too, 2026-12-06.)
  maxWidth: (value) =>
    value === "none" ||
    cssLength(value) ||
    /^\d+(?:\.\d+)?(?:%|ch|vw|vh)$/.test(value) ||
    MIN_OF_TWO_LENGTHS.test(value),
  maxHeight: (value) =>
    value === "none" ||
    cssLength(value) ||
    /^\d+(?:\.\d+)?(?:%|vw|vh)$/.test(value) ||
    MIN_OF_TWO_LENGTHS.test(value),
};
const sizingFields = new Set([
  "width",
  "height",
  "minWidth",
  "minHeight",
  "maxWidth",
  "maxHeight",
]);
const stateNames = new Set([
  "hover",
  "pressed",
  "selected",
  "selectedHover",
  "selectedPressed",
  "disabled",
  "focusVisible",
]);
const valueTypes = new Set<ValueType>([
  "string",
  "number",
  "boolean",
  "string[]",
  "items",
  "slot",
  "avatarSize",
  "avatarGroupSize",
  "columnSize",
  "columnStaticSize",
  "calendarDuration",
  "racColor",
  "numberFormat",
  "selectionCount",
  "selectionKeys",
  "selectionValue",
  "dateRange",
  "calendarValue",
  "autoFocus",
  "numberRange",
  "validationRules",
  "unavailableDates",
  "filterQuery",
  "filterPresets",
  "chartLayers",
  "chartTooltipFields",
  "assetRef",
  "labeledValue",
  "labeledFormat",
]);
/** State variables hold scalars only. */
const scalarValueTypes = new Set<ValueType>(["string", "number", "boolean"]);
const tokenTypes = new Set<TokenType>([
  "color",
  "length",
  "number",
  "string",
  "boolean",
]);
const presetValues = {
  tint: new Set(Object.keys(ADAPTIVE_ACCENT_V1)),
  neutral: new Set(NEUTRAL_PRESETS),
  radius: new Set(["none", "sm", "md", "lg", "xl"]),
  darkMode: new Set(["light", "dark", "system"]),
} as const;
const breakpointNames = new Set(["desktop", "tablet", "mobile"]);
const placementFields = new Set([
  "position",
  "left",
  "top",
  "gridColumnStart",
  "gridColumnEnd",
  "gridRowStart",
  "gridRowEnd",
]);
const idPattern =
  /^(project:(project|page|definition|definitionOverride|node|theme|designSystem|token|stateVariable|interaction|asset|view):[A-Za-z0-9][A-Za-z0-9_-]*|lib:(definition|template|token):[A-Za-z0-9][A-Za-z0-9_-]*|data:(collection|field|endpoint|apiServer|variable):[A-Za-z0-9][A-Za-z0-9_-]*)$/;

/** A list's row display (ADR-310 Phase 7 — a node's, or a template position's: ADR-334). */
function rowDisplay(value: unknown, at: string): void {
  const display = object(value, at);
  exact(display, ["mode", "size"], at);
  const size = display.size as number | undefined;
  if (
    typeof display.mode !== "string" ||
    !["more", "pages", "virtual"].includes(display.mode) ||
    (size !== undefined &&
      !(Number.isInteger(size) && size >= 1 && size <= 1000))
  )
    invalid("ROW_DISPLAY", at);
}
function invalid(code: string, at: string): never {
  throw new CatalogValidationError(code, at);
}
function object(value: unknown, at: string): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value))
    invalid("OBJECT_REQUIRED", at);
  return value as Record<string, unknown>;
}
function exact(
  value: Record<string, unknown>,
  allowed: readonly string[],
  at: string,
): void {
  for (const key of Object.keys(value))
    if (!allowed.includes(key)) invalid("UNKNOWN_FIELD", `${at}.${key}`);
}
function string(value: unknown, at: string): string {
  if (typeof value !== "string" || value.length === 0)
    invalid("STRING_REQUIRED", at);
  return value;
}
function scalar(value: unknown, at: string): void {
  if (typeof value === "number" && Number.isFinite(value)) return;
  if (typeof value === "string" || typeof value === "boolean") return;
  invalid("SCALAR_REQUIRED", at);
}
function id(value: unknown, prefix: string, at: string): string {
  const text = string(value, at);
  if (!idPattern.test(text) || !text.startsWith(prefix))
    invalid("INVALID_ID", at);
  return text;
}
/**
 * ADR-324 Decision 1 · 2 · 4 — a collection's 「모아서 저장」 shape. A connection that sends updates
 * or removes needs a key field (the collection's `keyField`, or a schema field `id` · `key` ·
 * `value`); a batch cannot carry `If-Match` (one header cannot state each row's version). The
 * endpoints' existence and methods are checked over the project (`validateDataReferences`).
 */
function collectionSave(
  value: unknown,
  schema: readonly Record<string, unknown>[],
  keyField: unknown,
): void {
  const save = object(value, "entry.save");
  exact(save, ["send", "conflict", "idempotency"], "entry.save");
  const send = object(save.send, "entry.save.send");
  let writesKeys = false;
  if (send.shape === "batch") {
    exact(send, ["shape", "endpointId", "atomic", "gzip"], "entry.save.send");
    id(send.endpointId, "data:endpoint:", "entry.save.send.endpointId");
    boolean(send.atomic, "entry.save.send.atomic");
    if (send.gzip !== undefined) boolean(send.gzip, "entry.save.send.gzip");
    writesKeys = true;
  } else if (send.shape === "rows") {
    exact(send, ["shape", "update", "create", "remove"], "entry.save.send");
    if (
      send.update === undefined &&
      send.create === undefined &&
      send.remove === undefined
    )
      invalid("SAVE_CONNECTION_REQUIRED", "entry.save.send");
    for (const kind of ["update", "create", "remove"] as const) {
      if (send[kind] === undefined) continue;
      const at = `entry.save.send.${kind}`;
      const connection = object(send[kind], at);
      exact(
        connection,
        kind === "update" ? ["endpointId", "body"] : ["endpointId"],
        at,
      );
      id(connection.endpointId, "data:endpoint:", `${at}.endpointId`);
      if (
        kind === "update" &&
        !["changed", "full"].includes(connection.body as string)
      )
        invalid("INVALID_SAVE_BODY", `${at}.body`);
      if (kind !== "create") writesKeys = true;
    }
  } else invalid("INVALID_SAVE_SHAPE", "entry.save.send.shape");
  if (save.conflict !== undefined) {
    const conflict = object(save.conflict, "entry.save.conflict");
    if (conflict.by === "version") {
      exact(conflict, ["by", "fieldId", "send"], "entry.save.conflict");
      string(conflict.fieldId, "entry.save.conflict.fieldId");
      const field = schema.find((item) => item.id === conflict.fieldId);
      if (!field || field.formula !== undefined)
        invalid("SAVE_VERSION_FIELD_MISSING", "entry.save.conflict.fieldId");
      if (!["body", "ifMatch"].includes(conflict.send as string))
        invalid("INVALID_SAVE_CONFLICT", "entry.save.conflict.send");
      if (send.shape === "batch" && conflict.send === "ifMatch")
        invalid("SAVE_BATCH_IF_MATCH", "entry.save.conflict.send");
    } else if (conflict.by === "recheck") {
      exact(conflict, ["by", "endpointId"], "entry.save.conflict");
      id(
        conflict.endpointId,
        "data:endpoint:",
        "entry.save.conflict.endpointId",
      );
    } else invalid("INVALID_SAVE_CONFLICT", "entry.save.conflict.by");
  }
  if (save.idempotency !== undefined) {
    const key = object(save.idempotency, "entry.save.idempotency");
    exact(key, ["in", "name"], "entry.save.idempotency");
    if (!["header", "body"].includes(key.in as string))
      invalid("INVALID_SAVE_IDEMPOTENCY", "entry.save.idempotency.in");
    string(key.name, "entry.save.idempotency.name");
  }
  // (A server identity is what an update · a remove addresses — a place key `row-1` is none.)
  if (
    writesKeys &&
    keyField === undefined &&
    !schema.some((field) =>
      ["id", "key", "value"].includes(field.key as string),
    )
  )
    invalid("SAVE_KEY_FIELD_REQUIRED", "entry.save");
}
/** ADR-294 — the value types an event property may carry. */
const EVENT_VALUE_TYPES = new Set([
  "string",
  "number",
  "boolean",
  "date",
  "object",
  "array",
]);
/** A component property key: a prop name (the `{key}` binding grammar). */
export const COMPONENT_PROPERTY_KEY = /^[a-zA-Z][a-zA-Z0-9_-]*$/;
/**
 * ADR-261 Decision 4 — the shape of a component's properties: unique keys, a kind, one or more
 * unique targets (a text target names its prop; a boolean target none). Each origin node · text
 * prop is driven by at most one property (the graph checks the targets exist in the origin).
 */
function componentProperties(value: unknown, at: string): void {
  if (!Array.isArray(value)) invalid("ARRAY_REQUIRED", at);
  const keys = new Set<string>();
  const driven = new Set<string>();
  for (const [index, raw] of value.entries()) {
    const path = `${at}[${index}]`;
    const property = object(raw, path);
    exact(
      property,
      [
        "key",
        "name",
        "kind",
        "targets",
        "preferred",
        "valueType",
        "variableId",
      ],
      path,
    );
    const key = string(property.key, `${path}.key`);
    if (!COMPONENT_PROPERTY_KEY.test(key))
      invalid("INVALID_PROPERTY_KEY", `${path}.key`);
    if (keys.has(key)) invalid("DUPLICATE_PROPERTY_KEY", `${path}.key`);
    keys.add(key);
    string(property.name, `${path}.name`);
    if (!COMPONENT_PROPERTY_KINDS.includes(property.kind as never))
      invalid("INVALID_PROPERTY_KIND", `${path}.kind`);
    // ADR-294 — an event · a variable drives no node (`targets: []`): an event's value type is
    // optional, a variable names its input variable (the graph checks it is the template root's).
    const output = property.kind === "event" || property.kind === "variable";
    if (!Array.isArray(property.targets))
      invalid("PROPERTY_TARGETS_REQUIRED", `${path}.targets`);
    if (output !== (property.targets.length === 0))
      invalid(
        output ? "PROPERTY_TARGETS_NOT_ALLOWED" : "PROPERTY_TARGETS_REQUIRED",
        `${path}.targets`,
      );
    if (property.valueType !== undefined) {
      if (property.kind !== "event")
        invalid("PROPERTY_VALUE_TYPE_EVENT_ONLY", `${path}.valueType`);
      if (!EVENT_VALUE_TYPES.has(property.valueType as string))
        invalid("INVALID_VALUE_TYPE", `${path}.valueType`);
    }
    if ((property.kind === "variable") !== (property.variableId !== undefined))
      invalid("PROPERTY_VARIABLE_REQUIRED", `${path}.variableId`);
    if (property.variableId !== undefined)
      id(property.variableId, "project:stateVariable:", `${path}.variableId`);
    for (const [targetIndex, rawTarget] of property.targets.entries()) {
      const targetAt = `${path}.targets[${targetIndex}]`;
      const target = object(rawTarget, targetAt);
      exact(target, ["id", "prop"], targetAt);
      const nodeId = id(target.id, "project:node:", `${targetAt}.id`);
      if (property.kind === "text") {
        const prop = string(target.prop, `${targetAt}.prop`);
        if (!COMPONENT_PROPERTY_KEY.test(prop))
          invalid("INVALID_PROPERTY_KEY", `${targetAt}.prop`);
      } else if (target.prop !== undefined)
        invalid("PROPERTY_PROP_TEXT_ONLY", `${targetAt}.prop`);
      const drives = `${property.kind}\u0000${nodeId}\u0000${target.prop ?? ""}`;
      if (driven.has(drives)) invalid("PROPERTY_TARGET_TAKEN", targetAt);
      driven.add(drives);
    }
    // ADR-261 Phase 5: an instance property's preferred components (Figma preferred values).
    if (property.preferred !== undefined) {
      if (property.kind !== "instance")
        invalid("PROPERTY_PREFERRED_INSTANCE_ONLY", `${path}.preferred`);
      if (!Array.isArray(property.preferred))
        invalid("ARRAY_REQUIRED", `${path}.preferred`);
      const seen = new Set<string>();
      for (const [preferredIndex, value] of property.preferred.entries()) {
        const preferredAt = `${path}.preferred[${preferredIndex}]`;
        if (
          typeof value !== "string" ||
          (!value.startsWith("project:definition:") &&
            !value.startsWith("lib:definition:"))
        )
          invalid("DEFINITION_ID_REQUIRED", preferredAt);
        if (seen.has(value)) invalid("DUPLICATE_PREFERRED", preferredAt);
        seen.add(value);
      }
    }
  }
}
/** A string (empty allowed — a cleared field). */
function text(value: unknown, at: string): string {
  if (typeof value !== "string") invalid("STRING_REQUIRED", at);
  return value;
}
function boolean(value: unknown, at: string): boolean {
  if (typeof value !== "boolean") invalid("BOOLEAN_REQUIRED", at);
  return value;
}
/** A JSON value: what a project file carries back unchanged (no `undefined`, no non-finite number). */
function jsonValue(value: unknown, at: string, depth = 0): void {
  if (depth > 32) invalid("VALUE_TOO_DEEP", at);
  if (value === null || typeof value === "string" || typeof value === "boolean")
    return;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) invalid("SCALAR_REQUIRED", at);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      jsonValue(item, `${at}[${index}]`, depth + 1),
    );
    return;
  }
  if (typeof value === "object") {
    for (const [key, item] of Object.entries(value as Record<string, unknown>))
      if (item !== undefined) jsonValue(item, `${at}.${key}`, depth + 1);
    return;
  }
  invalid("JSON_VALUE_REQUIRED", at);
}
/** ADR-286 — a collection's fields (the Data panel's columns). */
/**
 * ADR-343 Decision 6 — a rollup's own shape (the part one entry can check): the fold, its input,
 * the order of `first` · `last`, and a `where` of this shape only — fields of the other collection
 * (no reference path), literal values (no `!` reference: the aggregate is the same for every viewer),
 * no period condition (`period` names the validity). The other collection's side is checked where
 * both are in hand (`derivedFieldProblem`).
 */
function rollupShape(raw: unknown, at: string): void {
  const rollup = object(raw, at);
  exact(
    rollup,
    ["from", "fn", "field", "orderBy", "where", "period", "asOf"],
    at,
  );
  const from = object(rollup.from, `${at}.from`);
  exact(from, ["collectionId", "field"], `${at}.from`);
  string(from.collectionId, `${at}.from.collectionId`);
  string(from.field, `${at}.from.field`);
  if (!CATALOG_ROLLUP_FNS.includes(rollup.fn as never))
    invalid("ROLLUP_FN", `${at}.fn`);
  if (rollup.fn === "count") {
    if (rollup.field !== undefined)
      invalid("ROLLUP_FIELD_NOT_ALLOWED", `${at}.field`);
  } else string(rollup.field, `${at}.field`);
  if (rollup.orderBy !== undefined) {
    if (rollup.fn !== "first" && rollup.fn !== "last")
      invalid("ROLLUP_ORDER_NOT_ALLOWED", `${at}.orderBy`);
    const order = object(rollup.orderBy, `${at}.orderBy`);
    exact(order, ["field", "direction"], `${at}.orderBy`);
    string(order.field, `${at}.orderBy.field`);
    if (order.direction !== "ascending" && order.direction !== "descending")
      invalid("ROLLUP_ORDER_DIRECTION", `${at}.orderBy.direction`);
  }
  if (rollup.period !== undefined) string(rollup.period, `${at}.period`);
  if (rollup.asOf !== undefined) {
    if (!rollup.period) invalid("ROLLUP_ASOF_PERIOD", at);
    if (typeof rollup.asOf === "string") {
      if (
        !/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(rollup.asOf) ||
        !Number.isFinite(Date.parse(rollup.asOf))
      )
        invalid("ROLLUP_ASOF_DATE", at);
    } else {
      const source = object(rollup.asOf, `${at}.asOf`);
      exact(source, ["field"], at);
      string(source.field, `${at}.asOf.field`);
    }
  }
  if (rollup.where !== undefined) {
    viewQuery({ where: rollup.where }, `${at}`, ["where"]);
    const visit = (node: unknown, path: string): void => {
      const item = node as Record<string, unknown>;
      if (Array.isArray(item.items)) {
        item.items.forEach((child, index) =>
          visit(child, `${path}.items[${index}]`),
        );
        return;
      }
      if (item.period !== undefined)
        invalid("ROLLUP_WHERE_PERIOD", `${path}.period`);
      (item.fields as unknown[]).forEach((fieldPath, index) => {
        if ((fieldPath as unknown[]).length !== 1)
          invalid("ROLLUP_WHERE_PATH", `${path}.fields[${index}]`);
      });
      const values = Array.isArray(item.value) ? item.value : [item.value];
      for (const value of values)
        if (typeof value === "string" && value.startsWith("!"))
          invalid("ROLLUP_WHERE_VALUE", `${path}.value`);
      if (typeof item.enabled === "string")
        invalid("ROLLUP_WHERE_VALUE", `${path}.enabled`);
    };
    visit(rollup.where, `${at}.where`);
  }
}

/**
 * ADR-343 Decision 8 — a limit value: a finite number or a path of one step (an own field's id) or
 * two (a reference field's id, then the target field's id).
 */
function limitValueShape(raw: unknown, at: string): void {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) invalid("LIMIT_VALUE", at);
    return;
  }
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 2)
    invalid("LIMIT_VALUE", at);
  raw.forEach((step, index) => string(step, `${at}[${index}]`));
}
/** A limit declaration's own shape (what one entry can check: the numbers' order · the steps). */
function limitShape(raw: unknown, at: string): void {
  const limit = object(raw, at);
  exact(limit, ["max", "min", "warn", "action", "direction"], at);
  if (limit.max === undefined) invalid("LIMIT_MAX_REQUIRED", `${at}.max`);
  limitValueShape(limit.max, `${at}.max`);
  if (limit.min !== undefined) limitValueShape(limit.min, `${at}.min`);
  for (const step of ["warn", "action"] as const) {
    if (limit[step] === undefined) continue;
    const given = object(limit[step], `${at}.${step}`);
    exact(given, ["at", "as"], `${at}.${step}`);
    if (given.at === undefined) invalid("LIMIT_VALUE", `${at}.${step}.at`);
    limitValueShape(given.at, `${at}.${step}.at`);
    if (
      given.as !== undefined &&
      given.as !== "value" &&
      given.as !== "percent"
    )
      invalid("LIMIT_STEP_AS", `${at}.${step}.as`);
    // (A share is of the floor ~ ceiling span: 0 ~ 100.)
    if (
      given.as === "percent" &&
      (typeof given.at !== "number" || given.at < 0 || given.at > 100)
    )
      invalid("LIMIT_STEP_PERCENT", `${at}.${step}.at`);
  }
  if (
    limit.direction !== undefined &&
    limit.direction !== "up" &&
    limit.direction !== "down"
  )
    invalid("LIMIT_DIRECTION", `${at}.direction`);
  // (Numbers written in the declaration: the ceiling is above the floor. A path is read per row —
  //  a value that is not above the floor there is the grade 「unknown」, not a definition error.)
  const floor = limit.min === undefined ? 0 : limit.min;
  if (
    typeof limit.max === "number" &&
    typeof floor === "number" &&
    limit.max <= floor
  )
    invalid("LIMIT_NOT_ABOVE_FLOOR", `${at}.max`);
}
/** A limit part's own shape; the value field it names is checked among the siblings. */
function limitPartShape(raw: unknown, at: string): void {
  const part = object(raw, at);
  exact(part, ["of", "part"], at);
  string(part.of, `${at}.of`);
  if (!CATALOG_LIMIT_PARTS.includes(part.part as never))
    invalid("LIMIT_PART", `${at}.part`);
}

function dataFields(value: unknown, at: string, depth = 0): void {
  if (!Array.isArray(value)) invalid("ARRAY_REQUIRED", at);
  if (depth > 8) invalid("VALUE_TOO_DEEP", at);
  value.forEach((item, index) => {
    const field = object(item, `${at}[${index}]`);
    const here = `${at}[${index}]`;
    exact(
      field,
      [
        "id",
        "key",
        "type",
        "format",
        "label",
        "required",
        "defaultValue",
        "children",
        "reference",
        "formula",
        "rollup",
        "limit",
        "limitPart",
        "referenceMark",
        "semantic",
        "sharedDefinition",
        "encoding",
        // ADR-341 — the field's meaning (breakdown §4.1).
        "options",
        "numberFormat",
        "unit",
        "aggregate",
        "role",
        "visibility",
        "filterable",
        "titleField",
      ],
      here,
    );
    {
      const meaning = fieldMeaningProblem(
        field,
        value as readonly Record<string, unknown>[],
      );
      if (meaning) invalid(meaning.code, `${here}.${meaning.key}`);
    }
    // ADR-313 Decision 2 — a closed list of kinds, each for one field type.
    if (field.encoding !== undefined) {
      const problem = encodingProblem(
        field.encoding,
        field.type as string | undefined,
      );
      if (problem) invalid(problem, `${here}.encoding`);
    }
    if (field.format !== undefined) string(field.format, `${here}.format`);
    if (field.id !== undefined) string(field.id, `${here}.id`);
    // ADR-343 Decision 6 — a related-rows aggregate: its shape (the other collection's side — the
    //   target's references, input rules, cycles — is the entry-to-entry check, `derivedFieldProblem`).
    if (field.rollup !== undefined) {
      if (field.formula !== undefined)
        invalid("DERIVED_ONE_KIND", `${here}.rollup`);
      if (depth > 0) invalid("ROLLUP_NESTED", `${here}.rollup`);
      rollupShape(field.rollup, `${here}.rollup`);
    }
    // ADR-343 Decision 8 — a value field's limits (it stays what it is: stored · computed ·
    //   aggregated) and a limit part (a derived field — one kind only).
    if (field.limit !== undefined) {
      if (depth > 0) invalid("LIMIT_NESTED", `${here}.limit`);
      if (field.limitPart !== undefined)
        invalid("DERIVED_ONE_KIND", `${here}.limit`);
      if (field.type !== "number")
        invalid("LIMIT_VALUE_NUMBER", `${here}.limit`);
      limitShape(field.limit, `${here}.limit`);
    }
    if (field.limitPart !== undefined) {
      if (depth > 0) invalid("LIMIT_NESTED", `${here}.limitPart`);
      if (field.formula !== undefined || field.rollup !== undefined)
        invalid("DERIVED_ONE_KIND", `${here}.limitPart`);
      limitPartShape(field.limitPart, `${here}.limitPart`);
      const part = (field.limitPart as { part: string }).part;
      if (field.type !== (part === "level" ? "string" : "number"))
        invalid("LIMIT_PART_TYPE", `${here}.type`);
      // (A grade is read as ADR-341's choices: the five, in the order of urgency.)
      if (part === "level") {
        const options = field.options as
          readonly { value?: unknown }[] | undefined;
        if (
          !Array.isArray(options) ||
          options.length !== CATALOG_LIMIT_LEVELS.length ||
          options.some(
            (option, at) => option?.value !== CATALOG_LIMIT_LEVELS[at],
          )
        )
          invalid("LIMIT_LEVEL_OPTIONS", `${here}.options`);
      }
      const of = (field.limitPart as { of: string }).of;
      const sibling = (value as readonly Record<string, unknown>[]).find(
        (item) => item.id === of,
      );
      if (!sibling || sibling.limit === undefined)
        invalid("LIMIT_PART_TARGET", `${here}.limitPart.of`);
    }
    if (field.semantic !== undefined) {
      const semantic = object(field.semantic, `${here}.semantic`);
      exact(semantic, ["name", "version", "source"], `${here}.semantic`);
      string(semantic.name, `${here}.semantic.name`);
      if (semantic.version !== undefined)
        text(semantic.version, `${here}.semantic.version`);
      if (semantic.source !== undefined)
        text(semantic.source, `${here}.semantic.source`);
    }
    if (field.sharedDefinition !== undefined) {
      const shared = object(field.sharedDefinition, `${here}.sharedDefinition`);
      exact(shared, ["collectionId", "fieldId"], `${here}.sharedDefinition`);
      string(shared.collectionId, `${here}.sharedDefinition.collectionId`);
      string(shared.fieldId, `${here}.sharedDefinition.fieldId`);
    }
    if (field.referenceMark !== undefined) {
      // ADR-343 Decision 8 — only `false`, and only on a value this builder computes.
      if (
        field.referenceMark !== false ||
        (field.rollup === undefined && field.limitPart === undefined)
      )
        invalid("REFERENCE_MARK_TARGET", `${here}.referenceMark`);
    }
    if (field.formula !== undefined) {
      // ADR-291 — a computed field: its definition is checked when the engine is loaded (the
      // data sink loads it before writing one); a read before that keeps the shape check.
      string(field.formula, `${here}.formula`);
      const runtime = formulaRuntimeSync();
      if (runtime) {
        const problem = runtime.definitionError(
          runtime.engine,
          field as unknown as ComputedSchemaField & { formula: string },
          value as readonly ComputedSchemaField[],
        );
        if (problem) invalid(problem.code, `${here}.formula`);
      }
    }
    string(field.key, `${here}.key`);
    if (field.type !== undefined) string(field.type, `${here}.type`);
    if (field.label !== undefined) text(field.label, `${here}.label`);
    if (field.required !== undefined)
      boolean(field.required, `${here}.required`);
    if (field.defaultValue !== undefined)
      jsonValue(field.defaultValue, `${here}.defaultValue`);
    if (field.children !== undefined)
      dataFields(field.children, `${here}.children`, depth + 1);
    // (ADR-337 사용자 결정 4 — a page field's target is the Pages system collection, never stored.)
    if (field.type === "page" && field.reference !== undefined)
      invalid("PAGE_FIELD_REFERENCE", `${here}.reference`);
    if (field.reference !== undefined) {
      const reference = object(field.reference, `${here}.reference`);
      exact(
        reference,
        [
          "collectionId",
          "keyField",
          "inverseLabel",
          "constraints",
          "hierarchy",
        ],
        `${here}.reference`,
      );
      string(reference.collectionId, `${here}.reference.collectionId`);
      string(reference.keyField, `${here}.reference.keyField`);
      if (reference.inverseLabel !== undefined)
        text(reference.inverseLabel, `${here}.reference.inverseLabel`);
      if (reference.constraints !== undefined) {
        const rules = object(
          reference.constraints,
          `${here}.reference.constraints`,
        );
        exact(
          rules,
          ["required", "min", "max", "noOverlap", "serverUnique"],
          here,
        );
        if (
          rules.serverUnique !== undefined &&
          typeof rules.serverUnique !== "boolean"
        )
          invalid("RELATION_CONSTRAINT", here);
        if (rules.required !== undefined && typeof rules.required !== "boolean")
          invalid("RELATION_CONSTRAINT", here);
        for (const key of ["min", "max"]) {
          if (
            rules[key] !== undefined &&
            (typeof rules[key] !== "number" ||
              !Number.isSafeInteger(rules[key]) ||
              (rules[key] as number) < 0)
          )
            invalid("RELATION_CONSTRAINT", here);
        }
        if (
          typeof rules.min === "number" &&
          typeof rules.max === "number" &&
          rules.min > rules.max
        )
          invalid("RELATION_CONSTRAINT", here);
        if (rules.noOverlap !== undefined) string(rules.noOverlap, here);
      }
      // (ADR-351 Decision 1 — the hierarchy mark; which collection it may stand on is the cross-
      //  collection check's, `derivedFieldProblem`.)
      if (reference.hierarchy !== undefined) {
        const at = `${here}.reference.hierarchy`;
        const mark = object(reference.hierarchy, at);
        exact(mark, ["name", "kind", "hasChildren", "parentFromRequest"], at);
        if (!string(mark.name, `${at}.name`).trim())
          invalid("HIERARCHY_NAME", `${at}.name`);
        if (!(HIERARCHY_KINDS as readonly unknown[]).includes(mark.kind))
          invalid("HIERARCHY_KIND", `${at}.kind`);
        if (mark.hasChildren !== undefined)
          string(mark.hasChildren, `${at}.hasChildren`);
        if (
          mark.parentFromRequest !== undefined &&
          (mark.parentFromRequest !== true || field.formula !== undefined)
        )
          invalid("HIERARCHY_PARENT_SOURCE", `${at}.parentFromRequest`);
      }
      // (ADR-343 Decision 1 — a reference holds one value per cell: a nested field (an array's
      //  child) holds many, so it is never one.)
      if (depth > 0) invalid("REFERENCE_NESTED", `${here}.reference`);
    }
  });
  const runtime = formulaRuntimeSync();
  if (
    runtime &&
    value.some((item) => (item as { formula?: unknown }).formula !== undefined)
  ) {
    const loop = runtime.cycleError(
      runtime.engine,
      value as readonly ComputedSchemaField[],
    );
    if (loop) invalid(loop.code, at);
  }
}
const ASSET_URL = /^asset:sha256-[0-9a-f]{64}$/;
function assetUrl(value: unknown, at: string): void {
  if (typeof value !== "string" || !ASSET_URL.test(value))
    invalid("INVALID_ASSET_REF", at);
}
/**
 * ADR-286 Decision 5 — the site settings. `access` has no secret field (R6): the key sets are
 * closed, so a password · client secret · certificate never enters the document.
 */
function siteSettings(value: unknown, at: string): void {
  const site = object(value, at);
  exact(
    site,
    [
      "title",
      "description",
      "lang",
      "favicon",
      "appIcon",
      "appName",
      "themeColor",
      "socialImage",
      "search",
      "redirects",
      "access",
    ],
    at,
  );
  for (const key of ["title", "description", "appName"] as const)
    if (site[key] !== undefined) text(site[key], `${at}.${key}`);
  if (
    site.themeColor !== undefined &&
    !/^#[0-9a-f]{6}$/i.test(string(site.themeColor, `${at}.themeColor`))
  )
    invalid("INVALID_THEME_COLOR", `${at}.themeColor`);
  if (site.appIcon !== undefined) assetUrl(site.appIcon, `${at}.appIcon`);
  if (site.lang !== undefined) {
    const lang = string(site.lang, `${at}.lang`);
    if (!/^[A-Za-z]{2,8}(-[A-Za-z0-9]{1,8})*$/.test(lang))
      invalid("INVALID_LANG", `${at}.lang`);
  }
  if (site.favicon !== undefined) {
    const favicon = object(site.favicon, `${at}.favicon`);
    exact(favicon, ["light", "dark"], `${at}.favicon`);
    for (const key of ["light", "dark"] as const)
      if (favicon[key] !== undefined)
        assetUrl(favicon[key], `${at}.favicon.${key}`);
  }
  if (site.socialImage !== undefined)
    assetUrl(site.socialImage, `${at}.socialImage`);
  if (site.search !== undefined) {
    const search = object(site.search, `${at}.search`);
    exact(search, ["index", "sitemap", "robots"], `${at}.search`);
    boolean(search.index, `${at}.search.index`);
    boolean(search.sitemap, `${at}.search.sitemap`);
    if (search.robots !== "allow" && search.robots !== "none")
      invalid("INVALID_ROBOTS", `${at}.search.robots`);
  }
  if (site.redirects !== undefined) {
    if (!Array.isArray(site.redirects))
      invalid("ARRAY_REQUIRED", `${at}.redirects`);
    site.redirects.forEach((item, index) => {
      const here = `${at}.redirects[${index}]`;
      const redirect = object(item, here);
      exact(redirect, ["from", "to", "permanent"], here);
      const from = string(redirect.from, `${here}.from`);
      if (!from.startsWith("/")) invalid("INVALID_REDIRECT", `${here}.from`);
      string(redirect.to, `${here}.to`);
      boolean(redirect.permanent, `${here}.permanent`);
    });
  }
  if (site.access !== undefined) {
    const access = object(site.access, `${at}.access`);
    if (access.kind === "none") exact(access, ["kind"], `${at}.access`);
    else if (access.kind === "password") {
      exact(access, ["kind", "hint"], `${at}.access`);
      if (access.hint !== undefined) text(access.hint, `${at}.access.hint`);
    } else if (access.kind === "sso") {
      exact(
        access,
        [
          "kind",
          "protocol",
          "issuer",
          "metadataUrl",
          "clientId",
          "protectedPageIds",
        ],
        `${at}.access`,
      );
      if (access.protocol !== "saml" && access.protocol !== "oidc")
        invalid("INVALID_SSO_PROTOCOL", `${at}.access.protocol`);
      string(access.issuer, `${at}.access.issuer`);
      for (const key of ["metadataUrl", "clientId"] as const)
        if (access[key] !== undefined)
          string(access[key], `${at}.access.${key}`);
      if (access.protectedPageIds !== "all")
        list(
          access.protectedPageIds,
          "project:page:",
          `${at}.access.protectedPageIds`,
        );
    } else invalid("INVALID_SITE_ACCESS", `${at}.access.kind`);
  }
}
/** ADR-339 — a detail page's item declaration (shape; the graph checks what it names). */
function pageRecord(value: unknown, at: string): void {
  const record = object(value, at);
  exact(record, ["collectionId", "titleFieldId", "param", "keyFieldId"], at);
  if (record.collectionId !== undefined)
    id(record.collectionId, "data:collection:", `${at}.collectionId`);
  for (const key of ["titleFieldId", "keyFieldId"] as const)
    if (record[key] !== undefined)
      id(record[key], "data:field:", `${at}.${key}`);
  if (record.param !== undefined) string(record.param, `${at}.param`);
}
/** ADR-286 Decision 6 — a page's own settings. */
function pageMeta(value: unknown, at: string): void {
  const meta = object(value, at);
  exact(meta, ["title", "description", "socialImage", "hidden"], at);
  for (const key of ["title", "description"] as const)
    if (meta[key] !== undefined) text(meta[key], `${at}.${key}`);
  if (meta.socialImage !== undefined)
    assetUrl(meta.socialImage, `${at}.socialImage`);
  if (meta.hidden !== undefined) {
    const hidden = object(meta.hidden, `${at}.hidden`);
    exact(hidden, ["search", "sitemap"], `${at}.hidden`);
    for (const key of ["search", "sitemap"] as const)
      if (hidden[key] !== undefined)
        boolean(hidden[key], `${at}.hidden.${key}`);
  }
}
function list(value: unknown, prefix: string, at: string): string[] {
  if (!Array.isArray(value)) invalid("ARRAY_REQUIRED", at);
  const ids = value.map((item, index) => id(item, prefix, `${at}[${index}]`));
  if (ids.length !== new Set(ids).size) invalid("DUPLICATE_ID", at);
  return ids;
}
/**
 * A structured prop value: a list of strings, or a list of records whose cells are scalars; a
 * section record may hold one level of flat records (ADR-099 sections).
 */
function structuredValue(value: unknown[], at: string, nested = false): void {
  if (!nested && value.every((item) => typeof item === "string")) return;
  value.forEach((item, index) => {
    const row = object(item, `${at}[${index}]`);
    for (const [key, cell] of Object.entries(row)) {
      if (!key) invalid("UNKNOWN_FIELD", `${at}[${index}]`);
      if (Array.isArray(cell) && !nested)
        structuredValue(cell, `${at}[${index}].${key}`, true);
      else scalar(cell, `${at}[${index}].${key}`);
    }
  });
}
function authoredValue(
  value: unknown,
  at: string,
  allowNull = false,
  allowStructured = false,
): void {
  if (value === null && allowNull) return;
  if (Array.isArray(value)) {
    if (!allowStructured) invalid("SCALAR_REQUIRED", at);
    // (S2 체크리스트 부록 D.3 — a field's validation rules: their conditions nest; the accepts
    //  check — `validationRules` only on `validate` — is the graph's.)
    if (value.length && catalogValidationRulesFit(value)) return;
    // (ADR-320 — a filter bar's named sets: their trees nest.)
    if (value.length && catalogFilterPresetsFit(value)) return;
    // (ADR-328 — a Chart's layers: `radius` is a pair of numbers, `derive` a flat record.)
    if (value.length && catalogChartLayersFit(value)) return;
    return structuredValue(value, at);
  }
  if (typeof value !== "object" || value === null) return scalar(value, at);
  // ADR-256 Phase 9 · S2 formatOptions: a prop's typed object — a calendar duration or a number
  // format (the accepts check is the graph's).
  if (
    allowStructured &&
    (catalogLabeledValueFits(value) || catalogLabeledFormatFits(value))
  )
    return;
  if (allowStructured && !("kind" in value)) {
    if (
      !catalogCalendarDurationFits(value) &&
      !catalogNumberFormatFits(value) &&
      !catalogNumberRangeFits(value) &&
      // ADR-309 — a date range's `{start, end}` ISO texts.
      !catalogDateRangeFits(value) &&
      // S2 체크리스트 부록 D.3 — a date component's unavailable weekdays · dates.
      !catalogUnavailableDatesFit(value) &&
      // ADR-320 — a filter bar's start tree.
      !catalogFilterQueryFits(value)
    )
      invalid("INVALID_OBJECT_VALUE", at);
    return;
  }
  const ref = object(value, at);
  // ADR-299 — range-formatted text (a prop's value only — never a visual, a variable or a condition).
  if (ref.kind === "text") {
    if (!allowStructured) invalid("SCALAR_REQUIRED", at);
    return richText(ref, at);
  }
  if (ref.kind === "when") return propWhen(ref, at);
  if (ref.kind === "var") {
    exact(ref, ["kind", "ref"], at);
    if (typeof ref.ref !== "string" || !/^!var\.[^.]+/.test(ref.ref))
      invalid("WHEN_SUBJECT_VARIABLE", `${at}.ref`);
    return;
  }
  exact(ref, ["kind", "tokenId"], at);
  if (ref.kind !== "token") invalid("UNKNOWN_VALUE_KIND", at);
  id(ref.tokenId, "", `${at}.tokenId`);
  if (
    !(ref.tokenId as string).startsWith("lib:token:") &&
    !(ref.tokenId as string).startsWith("project:token:")
  )
    invalid("TOKEN_ID_REQUIRED", at);
}
/**
 * ADR-299 — a `RichText`: runs of non-empty text, marks only the range keys (`TEXT_RUN_MARK_KEYS`)
 * with a visual value's forms (a literal the visual field takes · a token), and already in normal
 * form (no token split by a run boundary, no empty run, no mergeable neighbours, at least one
 * marked run — a text without marks is stored as its string).
 */
function richText(node: Record<string, unknown>, at: string): void {
  exact(node, ["kind", "runs"], at);
  if (!Array.isArray(node.runs) || node.runs.length === 0)
    invalid("RICH_TEXT_RUNS_REQUIRED", `${at}.runs`);
  (node.runs as unknown[]).forEach((raw, index) => {
    const runAt = `${at}.runs[${index}]`;
    const run = object(raw, runAt);
    exact(run, ["text", "marks"], runAt);
    if (typeof run.text !== "string" || run.text.length === 0)
      invalid("RICH_TEXT_EMPTY_RUN", `${runAt}.text`);
    if (run.marks === undefined) return;
    const marks = object(run.marks, `${runAt}.marks`);
    for (const [key, item] of Object.entries(marks)) {
      if (!isTextRunMarkKey(key))
        invalid("UNKNOWN_FIELD", `${runAt}.marks.${key}`);
      authoredValue(item, `${runAt}.marks.${key}`);
      visualLiteral(key, item, `${runAt}.marks.${key}`);
      // (A literal mark is the CSS value's form — a weight · size number or text, a style ·
      //  decoration · color text; a token reference is checked above.)
      if (
        typeof item !== "object" &&
        !(
          typeof item === "string" ||
          (typeof item === "number" &&
            (key === "fontWeight" || key === "fontSize"))
        )
      )
        invalid("VISUAL_VALUE_TYPE", `${runAt}.marks.${key}`);
    }
  });
  if (!isNormalRichText(node as unknown as RichText))
    invalid("RICH_TEXT_NOT_NORMAL", at);
}
/**
 * ADR-284 Phase 6 — a prop's value condition: a variable subject (`!var.<id>[.path]`), a closed
 * comparison, and its value as a view condition's (a literal · a list · a reference).
 */
function propWhen(node: Record<string, unknown>, at: string): void {
  exact(node, ["kind", "subject", "op", "value"], at);
  if (typeof node.subject !== "string" || !/^!var\.[^.]+/.test(node.subject))
    invalid("WHEN_SUBJECT_VARIABLE", `${at}.subject`);
  const op = node.op as string;
  if (!VIEW_COMPARISONS.includes(op as never))
    invalid("UNKNOWN_COMPARISON", `${at}.op`);
  const isRef = typeof node.value === "string" && node.value.startsWith("!");
  if (VIEW_NO_VALUE_COMPARISONS.has(op)) {
    if (node.value !== undefined)
      invalid("COMPARISON_VALUE_NOT_ALLOWED", `${at}.value`);
  } else if (node.value === undefined)
    invalid("COMPARISON_VALUE_REQUIRED", `${at}.value`);
  else if (Array.isArray(node.value)) {
    if (!VIEW_LIST_COMPARISONS.has(op) && op !== "between")
      invalid("SCALAR_REQUIRED", `${at}.value`);
    node.value.forEach((item, index) => scalar(item, `${at}.value[${index}]`));
  } else {
    if (VIEW_LIST_COMPARISONS.has(op) && !isRef)
      invalid("COMPARISON_LIST_REQUIRED", `${at}.value`);
    scalar(node.value, `${at}.value`);
  }
}
/** `50%`, `10vw`, `2rem` … — a non-negative CSS length the layout resolves (not px). */
const relativeMinLength = (value: unknown): boolean =>
  typeof value === "string" &&
  /^\d+(?:\.\d+)?(?:%|vw|vh|vmin|vmax|dvw|dvh|svw|svh|lvw|lvh|em|rem|ch)$/.test(
    value,
  );

function visualLiteral(key: string, value: unknown, at: string): void {
  if (value && typeof value === "object") return; // typed token reference is checked separately
  if (
    [
      "color",
      "backgroundColor",
      "borderColor",
      "fill",
      "overflow",
      "borderStyle",
    ].includes(key) &&
    typeof value !== "string"
  )
    invalid("VISUAL_VALUE_TYPE", at);
  if (
    [
      "opacity",
      "fillAlpha",
      "thumbSize",
      "indentPerLevel",
      "iconGap",
      "iconSize",
      "lineHeight",
    ].includes(key) &&
    typeof value !== "number"
  )
    invalid("VISUAL_VALUE_TYPE", at);
  if (
    (key === "opacity" || key === "fillAlpha") &&
    typeof value === "number" &&
    (value < 0 || value > 1)
  )
    invalid("VISUAL_VALUE_RANGE", at);
  if (
    key === "overflow" &&
    !["visible", "hidden", "clip", "auto", "scroll"].includes(value as string)
  )
    invalid("INVALID_OVERFLOW", at);
  if (
    key === "borderStyle" &&
    !["solid", "dashed", "dotted"].includes(value as string)
  )
    invalid("INVALID_BORDER_STYLE", at);
  if (
    [
      // A node's minimum also takes a relative or viewport CSS length (the Styles Min W/H input).
      ...(value === "auto" ||
      relativeMinLength(value) ||
      // (A rule's floor that does not exceed its parent — Chart `min(320px, 100%)`, ADR-352. Library
      //  definitions only: no document stores it.)
      (at === "library.definition.visual.minWidth" &&
        MIN_OF_TWO_LENGTHS.test(String(value)))
        ? []
        : ["minHeight", "minWidth"]),
      "paddingX",
      "paddingY",
      "paddingTop",
      "paddingRight",
      "paddingBottom",
      "paddingLeft",
    ].includes(key) &&
    (typeof value !== "number" || value < 0)
  )
    invalid("VISUAL_VALUE_RANGE", at);
  if (
    (key === "lineHeight" || key === "iconSize") &&
    (typeof value !== "number" || value <= 0)
  )
    invalid("VISUAL_VALUE_RANGE", at);
  if (visualChoices[key]) {
    if (typeof value !== "string") invalid("VISUAL_VALUE_TYPE", at);
    if (!visualChoices[key].includes(value)) invalid("VISUAL_VALUE_CHOICE", at);
  }
  if (
    visualCssTextKeys.has(key) &&
    (typeof value !== "string" || !value.trim())
  )
    invalid("VISUAL_VALUE_TYPE", at);
  if (visualNumberKeys.has(key) && typeof value !== "number")
    invalid("VISUAL_VALUE_TYPE", at);
  if (
    (key.startsWith("radius") || /^border[A-Z][a-z]+Width$/.test(key)) &&
    typeof value === "number" &&
    value < 0
  )
    invalid("VISUAL_VALUE_RANGE", at);
  if (
    key === "aspectRatio" &&
    !(
      (typeof value === "number" && value > 0) ||
      (typeof value === "string" &&
        /^\d+(?:\.\d+)?\s*\/\s*\d+(?:\.\d+)?$|^auto$/.test(value))
    )
  )
    invalid("VISUAL_VALUE_RANGE", at);
}
function values(
  value: unknown,
  at: string,
  allowed?: ReadonlySet<string>,
): void {
  for (const [key, item] of Object.entries(object(value, at))) {
    if (!key || (allowed && !allowed.has(key)))
      invalid("UNKNOWN_FIELD", `${at}.${key}`);
    // Unrestricted keys are props/defaults: they may carry structured values.
    authoredValue(item, `${at}.${key}`, false, allowed === undefined);
    if (allowed === visualFields) visualLiteral(key, item, `${at}.${key}`);
  }
}
function writes(
  value: unknown,
  at: string,
  allowed?: ReadonlySet<string>,
  sizing = false,
): void {
  for (const [key, raw] of Object.entries(object(value, at))) {
    if (!key || (allowed && !allowed.has(key)))
      invalid("UNKNOWN_FIELD", `${at}.${key}`);
    const write = object(raw, `${at}.${key}`);
    if (write.kind === "set") {
      exact(write, ["kind", "value"], `${at}.${key}`);
      if (sizing) {
        if (
          write.value !== null &&
          (typeof write.value !== "number" || !Number.isFinite(write.value))
        )
          invalid("SIZING_VALUE_REQUIRED", `${at}.${key}`);
      } else {
        authoredValue(
          write.value,
          `${at}.${key}.value`,
          false,
          allowed === undefined,
        );
        if (allowed === visualFields)
          visualLiteral(key, write.value, `${at}.${key}.value`);
      }
    } else if (write.kind === "remove") {
      invalid("WRITE_REMOVE_NOT_DURABLE", `${at}.${key}`);
    } else if (write.kind === "mask") {
      exact(write, ["kind"], `${at}.${key}`);
      if (sizing && write.kind === "mask")
        invalid("SIZING_MASK_FORBIDDEN", `${at}.${key}`);
    } else invalid("UNKNOWN_WRITE_KIND", `${at}.${key}`);
  }
}
function stateRules(value: unknown, at: string): void {
  for (const [key, rule] of Object.entries(object(value, at))) {
    if (!stateNames.has(key)) invalid("UNKNOWN_STATE", `${at}.${key}`);
    writes(rule, `${at}.${key}`, visualFields);
  }
}
/** Code catalog rule layout values (the Header rule · a standalone ListBox's section header are sticky — ADR-267). */
function layoutValues(value: unknown, at: string): void {
  for (const [key, item] of Object.entries(object(value, at))) {
    const accepts = layoutValueChoices[key as LayoutField];
    if (!accepts) invalid("UNKNOWN_FIELD", `${at}.${key}`);
    if (typeof item !== "string" || !accepts(item))
      invalid("INVALID_LAYOUT_VALUE", `${at}.${key}`);
  }
}
/** Node-authored layout writes: each `set` value is checked like a rule layout value. */
function layoutWrites(value: unknown, at: string): void {
  for (const [key, raw] of Object.entries(object(value, at))) {
    const accepts = layoutValueChoices[key as LayoutField];
    if (!accepts) invalid("UNKNOWN_FIELD", `${at}.${key}`);
    const write = object(raw, `${at}.${key}`);
    if (write.kind === "set") {
      exact(write, ["kind", "value"], `${at}.${key}`);
      // ADR-298 Phase 3 — an inset side · gap longhand may be a theme token (its type is the graph's).
      if (
        LAYOUT_TOKEN_FIELDS.has(key) &&
        typeof write.value === "object" &&
        write.value !== null
      ) {
        tokenUseShape(write.value, `${at}.${key}.value`);
        continue;
      }
      if (typeof write.value !== "string" || !accepts(write.value))
        invalid("INVALID_LAYOUT_VALUE", `${at}.${key}`);
    } else if (write.kind === "mask") exact(write, ["kind"], `${at}.${key}`);
    else if (write.kind === "remove")
      invalid("WRITE_REMOVE_NOT_DURABLE", `${at}.${key}`);
    else invalid("UNKNOWN_WRITE_KIND", `${at}.${key}`);
  }
}
const unit = (value: unknown): boolean =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= 1;
/** ADR-298 Phase 3 — the layout fields that take a theme token (`LayoutTokenField`). */
const LAYOUT_TOKEN_FIELDS: ReadonlySet<string> = new Set([
  "insetLeft",
  "insetTop",
  "insetRight",
  "insetBottom",
  "rowGap",
  "columnGap",
]);
/** A `TokenUse` (`{ kind: "token", tokenId }` — a library or project token id). */
function tokenUseShape(value: unknown, at: string): void {
  const ref = object(value, at);
  exact(ref, ["kind", "tokenId"], at);
  if (ref.kind !== "token") invalid("UNKNOWN_VALUE_KIND", at);
  id(ref.tokenId, "", `${at}.tokenId`);
  if (
    !(ref.tokenId as string).startsWith("lib:token:") &&
    !(ref.tokenId as string).startsWith("project:token:")
  )
    invalid("TOKEN_ID_REQUIRED", at);
}
/** A fill color: `#RRGGBBAA`, or a theme color token (ADR-298 Phase 3 — its type is the graph's). */
const fillColor = (value: unknown): boolean => {
  if (typeof value === "string") return /^#[0-9a-fA-F]{8}$/.test(value);
  if (!value || typeof value !== "object") return false;
  const ref = value as Record<string, unknown>;
  return (
    Object.keys(ref).length === 2 &&
    ref.kind === "token" &&
    typeof ref.tokenId === "string" &&
    (ref.tokenId.startsWith("lib:token:") ||
      ref.tokenId.startsWith("project:token:"))
  );
};
const fillBlendModes = new Set([
  "normal",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "color-dodge",
  "color-burn",
  "hard-light",
  "soft-light",
  "difference",
  "exclusion",
]);
function point(value: unknown, at: string): void {
  if (
    !Array.isArray(value) ||
    value.length !== 2 ||
    !value.every((axis) => typeof axis === "number" && Number.isFinite(axis))
  )
    invalid("FILL_POINT", at);
}
function fillLayers(value: unknown, at: string): void {
  if (!Array.isArray(value)) invalid("ARRAY_REQUIRED", at);
  const ids = new Set<string>();
  value.forEach((raw, index) => {
    const layerAt = `${at}[${index}]`;
    const layer = object(raw, layerAt);
    const base = ["kind", "id", "enabled", "opacity", "blendMode"];
    const stops = () => {
      if (!Array.isArray(layer.stops) || layer.stops.length < 2)
        invalid("FILL_STOPS", `${layerAt}.stops`);
      for (const [stopIndex, rawStop] of layer.stops.entries()) {
        const stop = object(rawStop, `${layerAt}.stops[${stopIndex}]`);
        exact(stop, ["color", "position"], `${layerAt}.stops[${stopIndex}]`);
        if (!fillColor(stop.color) || !unit(stop.position))
          invalid("FILL_STOP_VALUE", `${layerAt}.stops[${stopIndex}]`);
      }
    };
    const center = () => {
      const c = object(layer.center, `${layerAt}.center`);
      exact(c, ["x", "y"], `${layerAt}.center`);
      if (!unit(c.x) || !unit(c.y)) invalid("FILL_CENTER", `${layerAt}.center`);
    };
    const rotation = () => {
      if (
        typeof layer.rotation !== "number" ||
        !Number.isFinite(layer.rotation)
      )
        invalid("FILL_ROTATION", `${layerAt}.rotation`);
    };
    switch (layer.kind) {
      case "color":
        exact(layer, [...base, "color"], layerAt);
        if (!fillColor(layer.color)) invalid("FILL_COLOR", `${layerAt}.color`);
        break;
      case "linear-gradient":
        exact(layer, [...base, "stops", "rotation"], layerAt);
        stops();
        rotation();
        break;
      case "radial-gradient": {
        exact(layer, [...base, "stops", "center", "radius"], layerAt);
        stops();
        center();
        const radius = object(layer.radius, `${layerAt}.radius`);
        exact(radius, ["width", "height"], `${layerAt}.radius`);
        if (
          typeof radius.width !== "number" ||
          typeof radius.height !== "number" ||
          radius.width < 0 ||
          radius.height < 0
        )
          invalid("FILL_RADIUS", `${layerAt}.radius`);
        break;
      }
      case "angular-gradient":
        exact(layer, [...base, "stops", "center", "rotation"], layerAt);
        stops();
        center();
        rotation();
        break;
      case "image":
        exact(layer, [...base, "url", "mode"], layerAt);
        string(layer.url, `${layerAt}.url`);
        if (!["stretch", "fill", "fit"].includes(layer.mode as string))
          invalid("FILL_IMAGE_MODE", `${layerAt}.mode`);
        break;
      case "mesh-gradient": {
        exact(layer, [...base, "rows", "columns", "points"], layerAt);
        for (const axis of ["rows", "columns"])
          if (!Number.isInteger(layer[axis]) || (layer[axis] as number) < 1)
            invalid("FILL_MESH_GRID", `${layerAt}.${axis}`);
        if (!Array.isArray(layer.points))
          invalid("ARRAY_REQUIRED", `${layerAt}.points`);
        for (const [pointIndex, rawPoint] of layer.points.entries()) {
          const pointAt = `${layerAt}.points[${pointIndex}]`;
          const p = object(rawPoint, pointAt);
          exact(
            p,
            [
              "position",
              "color",
              "leftHandle",
              "rightHandle",
              "topHandle",
              "bottomHandle",
            ],
            pointAt,
          );
          point(p.position, `${pointAt}.position`);
          if (!fillColor(p.color)) invalid("FILL_COLOR", `${pointAt}.color`);
          for (const handle of [
            "leftHandle",
            "rightHandle",
            "topHandle",
            "bottomHandle",
          ])
            if (p[handle] !== undefined)
              point(p[handle], `${pointAt}.${handle}`);
        }
        break;
      }
      default:
        invalid("FILL_KIND", `${layerAt}.kind`);
    }
    const layerId = string(layer.id, `${layerAt}.id`);
    if (ids.has(layerId)) invalid("DUPLICATE_ID", `${layerAt}.id`);
    ids.add(layerId);
    if (typeof layer.enabled !== "boolean")
      invalid("FILL_ENABLED_BOOLEAN", `${layerAt}.enabled`);
    if (!unit(layer.opacity))
      invalid("FILL_OPACITY_RANGE", `${layerAt}.opacity`);
    if (!fillBlendModes.has(layer.blendMode as string))
      invalid("FILL_BLEND_MODE", `${layerAt}.blendMode`);
  });
}
function fillSizing(value: unknown, at: string): void {
  for (const [axis, raw] of Object.entries(object(value, at))) {
    if (axis !== "width" && axis !== "height")
      invalid("UNKNOWN_FIELD", `${at}.${axis}`);
    if (raw === null) continue;
    const intent = object(raw, `${at}.${axis}`);
    exact(intent, ["factor"], `${at}.${axis}`);
    if (
      typeof intent.factor !== "number" ||
      !Number.isFinite(intent.factor) ||
      intent.factor <= 0
    )
      invalid("FILL_FACTOR_RANGE", `${at}.${axis}.factor`);
  }
}
function responsiveLayers(value: unknown, at: string): void {
  for (const [breakpoint, raw] of Object.entries(object(value, at))) {
    if (breakpoint !== "tablet" && breakpoint !== "mobile")
      invalid("RESPONSIVE_BREAKPOINT", `${at}.${breakpoint}`);
    const layerAt = `${at}.${breakpoint}`;
    const layer = object(raw, layerAt);
    exact(layer, ["visual", "layout", "sizing", "fillSizing"], layerAt);
    if (layer.visual !== undefined)
      writes(layer.visual, `${layerAt}.visual`, visualFields);
    if (layer.layout !== undefined)
      layoutWrites(layer.layout, `${layerAt}.layout`);
    if (layer.sizing !== undefined)
      writes(layer.sizing, `${layerAt}.sizing`, sizingFields, true);
    if (layer.fillSizing !== undefined)
      fillSizing(layer.fillSizing, `${layerAt}.fillSizing`);
  }
}
function visibility(value: unknown, at: string): void {
  for (const [breakpoint, shown] of Object.entries(object(value, at))) {
    if (!breakpointNames.has(breakpoint))
      invalid("UNKNOWN_BREAKPOINT", `${at}.${breakpoint}`);
    if (typeof shown !== "boolean")
      invalid("VISIBILITY_BOOLEAN", `${at}.${breakpoint}`);
  }
}
function themeOverride(value: unknown, at: string): void {
  const override = object(value, at);
  exact(override, ["mode", "tint"], at);
  if (
    override.mode !== undefined &&
    override.mode !== "light" &&
    override.mode !== "dark"
  )
    invalid("THEME_OVERRIDE_VALUE", `${at}.mode`);
  if (
    override.tint !== undefined &&
    !presetValues.tint.has(override.tint as never)
  )
    invalid("THEME_OVERRIDE_VALUE", `${at}.tint`);
}
function propCondition(
  value: unknown,
  at: string,
  accepted: Record<string, unknown> | undefined,
  choices: Record<string, unknown> | undefined,
): void {
  const condition = object(value, at);
  for (const [prop, item] of Object.entries(condition)) {
    scalar(item, `${at}.${prop}`);
    // (A derived variant prop — never authored, so no `accepts` entry: `derivedVariantProps.ts`.)
    if (!accepted || CATALOG_DERIVED_VARIANT_PROPS.has(prop)) continue;
    if (!accepted[prop])
      invalid("CONDITION_PROP_NOT_ACCEPTED", `${at}.${prop}`);
    if (!scalarFitsType(item, String(accepted[prop])))
      invalid("CONDITION_PROP_TYPE", `${at}.${prop}`);
    const allowed = choices?.[prop];
    if (Array.isArray(allowed) && !allowed.includes(item))
      invalid("CONDITION_PROP_CHOICE", `${at}.${prop}`);
  }
}
/** A rule's `layoutTokens` (`LayoutTokenUses`): a token use per layout length key it states. */
function layoutTokenUses(rule: Record<string, unknown>, at: string): void {
  if (rule.layoutTokens === undefined) return;
  for (const [key, use] of Object.entries(
    object(rule.layoutTokens, `${at}.layoutTokens`),
  )) {
    const token = object(use, `${at}.layoutTokens.${key}`);
    exact(token, ["kind", "tokenId"], `${at}.layoutTokens.${key}`);
    if (
      !/^(margin(Left|Right|Top|Bottom)|(row|column)Gap|max(Width|Height))$/.test(
        key,
      ) ||
      token.kind !== "token" ||
      typeof (rule.layout as Record<string, unknown> | undefined)?.[key] !==
        "string"
    )
      invalid("INVALID_LAYOUT_VALUE", `${at}.layoutTokens.${key}`);
    string(token.tokenId, `${at}.layoutTokens.${key}.tokenId`);
  }
}

function ruleOutput(
  item: Record<string, unknown>,
  at: string,
  /** A part rule's: its line may be `inherit` (`applyRuleVisual`). */
  partRule = false,
): void {
  if (item.state !== undefined && !stateNames.has(item.state as string))
    invalid("UNKNOWN_STATE", `${at}.state`);
  if (item.visual !== undefined) {
    // (A part rule's line may be `inherit` — the sheet's: the child takes its parent's, an earlier rule's
    //  line goes — `applyRuleVisual`. Not a document value.)
    const visual = { ...object(item.visual, `${at}.visual`) };
    if (partRule && visual.lineHeight === "inherit") delete visual.lineHeight;
    values(visual, `${at}.visual`, visualFields);
  }
  if (item.layout !== undefined) layoutValues(item.layout, `${at}.layout`);
  const size =
    Object.keys((item.visual as object | undefined) ?? {}).length +
    Object.keys((item.layout as object | undefined) ?? {}).length;
  if (size === 0) invalid("EMPTY_RULE_OUTPUT", at);
}
function accepts(value: unknown, at: string): void {
  for (const [key, type] of Object.entries(object(value, at)))
    if (!key || !valueTypes.has(type as ValueType))
      invalid("INVALID_PROP_CONTRACT", `${at}.${key}`);
}
function address(value: unknown, at: string): InstanceAddress {
  const data = object(value, at);
  exact(data, ["instances", "templatePath"], at);
  if (!Array.isArray(data.instances) || data.instances.length === 0)
    invalid("INSTANCE_PATH_REQUIRED", at);
  data.instances.forEach((item, index) => {
    const text = id(item, "", `${at}.instances[${index}]`);
    if (!text.startsWith("project:node:") && !text.startsWith("lib:template:"))
      invalid("INSTANCE_ID_REQUIRED", at);
  });
  if (!Array.isArray(data.templatePath) || data.templatePath.length === 0)
    invalid("TEMPLATE_PATH_REQUIRED", at);
  data.templatePath.forEach((item, index) => {
    const text = id(item, "", `${at}.templatePath[${index}]`);
    if (!text.startsWith("project:node:") && !text.startsWith("lib:template:"))
      invalid("TEMPLATE_ID_REQUIRED", at);
  });
  return value as InstanceAddress;
}
const DESCENDANT_PATCH_FIELDS = [
  "props",
  "visual",
  "sizing",
  "stateRules",
  "enabled",
  "layout",
  "fills",
  "fillSizing",
  "responsive",
  "visibility",
  "displayState",
  "interactions",
] as const;
/** A `patch`'s (or a `fillSlot`'s own) field writes; true when it holds one. */
function descendantPatchFields(
  item: Record<string, unknown>,
  at: string,
): boolean {
  if (item.layout !== undefined) layoutWrites(item.layout, `${at}.layout`);
  if (item.fills !== undefined) fillLayers(item.fills, `${at}.fills`);
  if (item.fillSizing !== undefined)
    fillSizing(item.fillSizing, `${at}.fillSizing`);
  if (item.responsive !== undefined)
    responsiveLayers(item.responsive, `${at}.responsive`);
  if (item.visibility !== undefined)
    visibility(item.visibility, `${at}.visibility`);
  if (item.enabled !== undefined && typeof item.enabled !== "boolean")
    invalid("ENABLED_BOOLEAN", `${at}.enabled`);
  if (
    item.displayState !== undefined &&
    !DISPLAY_STATE_NAMES.includes(item.displayState as DisplayStateName)
  )
    invalid("DISPLAY_STATE_UNKNOWN", `${at}.displayState`);
  if (item.interactions !== undefined) {
    // ADR-281 Decision 4 — origin rule → "off" | this instance's rule (both interaction ids).
    const map = object(item.interactions, `${at}.interactions`);
    for (const [key, value] of Object.entries(map)) {
      id(key, "project:interaction:", `${at}.interactions`);
      if (value !== "off")
        id(value, "project:interaction:", `${at}.interactions.${key}`);
    }
  }
  if (item.props !== undefined) writes(item.props, `${at}.props`);
  if (item.visual !== undefined)
    writes(item.visual, `${at}.visual`, visualFields);
  if (item.sizing !== undefined)
    writes(item.sizing, `${at}.sizing`, sizingFields, true);
  if (item.stateRules !== undefined)
    stateRules(item.stateRules, `${at}.stateRules`);
  return DESCENDANT_PATCH_FIELDS.some((field) => item[field] !== undefined);
}
function descendant(value: unknown, at: string): void {
  const item = object(value, at);
  if (item.kind === "patch") {
    exact(item, ["kind", "address", ...DESCENDANT_PATCH_FIELDS], at);
    address(item.address, `${at}.address`);
    if (!descendantPatchFields(item, at)) invalid("EMPTY_PATCH", at);
  } else if (item.kind === "replace") {
    exact(item, ["kind", "address", "replacementId"], at);
    address(item.address, `${at}.address`);
    id(item.replacementId, "project:node:", `${at}.replacementId`);
  } else if (item.kind === "fillSlot") {
    exact(
      item,
      ["kind", "address", "childIds", ...DESCENDANT_PATCH_FIELDS],
      at,
    );
    address(item.address, `${at}.address`);
    list(item.childIds, "project:node:", `${at}.childIds`);
    descendantPatchFields(item, at);
  } else invalid("UNKNOWN_OVERRIDE_KIND", at);
}
function binding(value: unknown, at: string): void {
  const item = object(value, at);
  exact(
    item,
    ["collectionId", "fieldMap", "key", "viewId", "view", "options"],
    at,
  );
  id(item.collectionId, "data:collection:", `${at}.collectionId`);
  if (item.key !== undefined) string(item.key, `${at}.key`);
  // ADR-341 Decision 4 — the field whose choices are the rows: a field id, never with a key or a view.
  if (item.options !== undefined) {
    id(item.options, "data:field:", `${at}.options`);
    if (
      item.key !== undefined ||
      item.view !== undefined ||
      item.viewId !== undefined
    )
      invalid("OPTIONS_WITH_KEY_OR_VIEW", `${at}.options`);
  }
  // ADR-284 Decision 1 — a shared view, or the binding's own (built-in) view: never both. A
  // built-in view filters · sorts its list; grouping · aggregates are a derived (shared) view's.
  if (item.viewId !== undefined)
    id(item.viewId, "project:view:", `${at}.viewId`);
  if (item.view !== undefined) {
    if (item.viewId !== undefined) invalid("VIEW_AND_VIEW_ID", `${at}.view`);
    const query = viewQuery(item.view, `${at}.view`, []);
    if (
      query.groupBy !== undefined ||
      query.aggregates !== undefined ||
      query.emptyGroups !== undefined ||
      query.facet !== undefined
    )
      invalid("VIEW_AGGREGATE_DERIVED_ONLY", `${at}.view`);
  }
  for (const [key, value] of Object.entries(
    object(item.fieldMap, `${at}.fieldMap`),
  )) {
    if (!key) invalid("INVALID_FIELD_MAP", at);
    // (ADR-351 Decision 4 — 「has children」 is the hierarchy's, not a binding's role.)
    if (key === "hasChildren")
      invalid("HIERARCHY_BINDING", `${at}.fieldMap.${key}`);
    id(value, "data:field:", `${at}.fieldMap.${key}`);
  }
}
const VIEW_LIST_COMPARISONS = new Set(["oneOf", "containsAny", "containsAll"]);
const VIEW_NO_VALUE_COMPARISONS = new Set(["exists", "notExists"]);
/** ADR-284 — field ids through reference fields (`[teamId, name]`). */
function dataFieldPath(value: unknown, at: string): void {
  if (!Array.isArray(value) || value.length === 0)
    invalid("FIELD_PATH_REQUIRED", at);
  value.forEach((field, index) => id(field, "data:field:", `${at}[${index}]`));
}
/**
 * ADR-284 — a view's query: the condition tree (ids unique in the view, an `or` group never
 * empty), the comparison × value shape (a list for `oneOf` · `containsAny` · `containsAll`, two
 * ends for `between`, none for `exists` · `notExists`, a unit for `withinLast` — a value may be a
 * reference string), grouping, aggregates (`as` unique) and the sort. Field types × comparisons
 * are the data's (the schema lives outside the document) — the panel and the run check them.
 */
function viewQuery(
  value: unknown,
  at: string,
  extra: readonly string[],
): Record<string, unknown> {
  const item = object(value, at);
  exact(
    item,
    [
      "where",
      "groupBy",
      "emptyGroups",
      "facet",
      "aggregates",
      "sort",
      ...extra,
    ],
    at,
  );
  const ids = new Set<string>();
  const unique = (raw: unknown, path: string) => {
    const text = string(raw, path);
    if (ids.has(text)) invalid("DUPLICATE_CONDITION_ID", path);
    ids.add(text);
  };
  const conditionValue = (raw: unknown, path: string) => {
    if (Array.isArray(raw))
      raw.forEach((cell, index) => scalar(cell, `${path}[${index}]`));
    else scalar(raw, path);
  };
  const group = (raw: unknown, path: string): void => {
    const node = object(raw, path);
    exact(node, ["id", "op", "items"], path);
    unique(node.id, `${path}.id`);
    if (node.op !== "and" && node.op !== "or")
      invalid("INVALID_GROUP_OP", `${path}.op`);
    if (!Array.isArray(node.items)) invalid("ARRAY_REQUIRED", `${path}.items`);
    if (node.op === "or" && node.items.length === 0)
      invalid("EMPTY_OR_GROUP", `${path}.items`);
    node.items.forEach((child, index) => {
      const childAt = `${path}.items[${index}]`;
      if (object(child, childAt).items !== undefined) group(child, childAt);
      else condition(child, childAt);
    });
  };
  const condition = (raw: unknown, path: string): void => {
    const node = object(raw, path);
    exact(
      node,
      [
        "id",
        "fields",
        "op",
        "value",
        "skip",
        "enabled",
        "sensitivity",
        "unit",
        "period",
      ],
      path,
    );
    unique(node.id, `${path}.id`);
    const op = node.op as string;
    if (!VIEW_COMPARISONS.includes(op as never))
      invalid("UNKNOWN_COMPARISON", `${path}.op`);
    // ADR-343 Decision 4 — a period condition names a period of the collection and reads two of its
    //   fields as one span: `validAt` (a moment · no value = now) · `overlaps` (`[from, to)`).
    if (node.period !== undefined || op === "validAt" || op === "overlaps") {
      if (typeof node.period !== "string" || node.period === "")
        invalid("PERIOD_REQUIRED", `${path}.period`);
      if (op !== "validAt" && op !== "overlaps")
        invalid("PERIOD_COMPARISON", `${path}.op`);
      if (!Array.isArray(node.fields) || node.fields.length !== 0)
        invalid("PERIOD_FIELDS_NOT_ALLOWED", `${path}.fields`);
      if (node.unit !== undefined || node.sensitivity !== undefined)
        invalid("COMPARISON_UNIT_NOT_ALLOWED", `${path}.unit`);
      const asked = node.value;
      const isRef = typeof asked === "string" && asked.startsWith("!");
      if (op === "overlaps") {
        if (!isRef && (!Array.isArray(asked) || asked.length !== 2))
          invalid("COMPARISON_RANGE_REQUIRED", `${path}.value`);
        conditionValue(asked, `${path}.value`);
      } else if (asked !== undefined) {
        if (Array.isArray(asked)) invalid("SCALAR_REQUIRED", `${path}.value`);
        scalar(asked, `${path}.value`);
      }
      if (node.skip !== undefined)
        invalid("COMPARISON_UNIT_NOT_ALLOWED", `${path}.skip`);
      if (node.enabled !== undefined) {
        scalar(node.enabled, `${path}.enabled`);
        if (
          typeof node.enabled !== "boolean" &&
          !(typeof node.enabled === "string" && node.enabled.startsWith("!"))
        )
          invalid("CONDITION_ENABLED_BOOLEAN", `${path}.enabled`);
      }
      return;
    }
    if (!Array.isArray(node.fields) || node.fields.length === 0)
      invalid("FIELDS_REQUIRED", `${path}.fields`);
    node.fields.forEach((field, index) =>
      dataFieldPath(field, `${path}.fields[${index}]`),
    );
    const isRef = typeof node.value === "string" && node.value.startsWith("!");
    if (VIEW_NO_VALUE_COMPARISONS.has(op)) {
      if (node.value !== undefined)
        invalid("COMPARISON_VALUE_NOT_ALLOWED", `${path}.value`);
    } else if (node.value === undefined)
      invalid("COMPARISON_VALUE_REQUIRED", `${path}.value`);
    else if (VIEW_LIST_COMPARISONS.has(op)) {
      if (!isRef && !Array.isArray(node.value))
        invalid("COMPARISON_LIST_REQUIRED", `${path}.value`);
      conditionValue(node.value, `${path}.value`);
    } else if (op === "between") {
      if (!isRef && (!Array.isArray(node.value) || node.value.length !== 2))
        invalid("COMPARISON_RANGE_REQUIRED", `${path}.value`);
      conditionValue(node.value, `${path}.value`);
    } else if (Array.isArray(node.value))
      invalid("SCALAR_REQUIRED", `${path}.value`);
    else scalar(node.value, `${path}.value`);
    if (op === "withinLast" || op === "withinNext") {
      if (!["day", "week", "month", "year"].includes(node.unit as string))
        invalid("COMPARISON_UNIT_REQUIRED", `${path}.unit`);
    } else if (node.unit !== undefined)
      invalid("COMPARISON_UNIT_NOT_ALLOWED", `${path}.unit`);
    if (node.skip !== undefined && node.skip !== "empty")
      scalar(node.skip, `${path}.skip`);
    if (node.enabled !== undefined) {
      scalar(node.enabled, `${path}.enabled`);
      if (
        typeof node.enabled !== "boolean" &&
        !(typeof node.enabled === "string" && node.enabled.startsWith("!"))
      )
        invalid("CONDITION_ENABLED_BOOLEAN", `${path}.enabled`);
    }
    if (
      node.sensitivity !== undefined &&
      !["base", "accent", "case", "variant"].includes(
        node.sensitivity as string,
      )
    )
      invalid("INVALID_SENSITIVITY", `${path}.sensitivity`);
  };
  group(item.where, `${at}.where`);
  if (item.groupBy !== undefined) {
    if (!Array.isArray(item.groupBy) || item.groupBy.length === 0)
      invalid("GROUP_BY_REQUIRED", `${at}.groupBy`);
    item.groupBy.forEach((field, index) =>
      dataFieldPath(field, `${at}.groupBy[${index}]`),
    );
  }
  if (item.emptyGroups !== undefined) {
    if (item.emptyGroups !== "all")
      invalid("INVALID_EMPTY_GROUPS", `${at}.emptyGroups`);
    if (item.groupBy === undefined)
      invalid("GROUP_BY_REQUIRED", `${at}.groupBy`);
  }
  if (item.facet !== undefined) {
    // (ADR-315 Phase 3 — candidate values are a grouping's: `true`, on a view that groups.)
    if (item.facet !== true) invalid("INVALID_FACET", `${at}.facet`);
    if (item.groupBy === undefined)
      invalid("GROUP_BY_REQUIRED", `${at}.groupBy`);
  }
  if (item.aggregates !== undefined) {
    if (!Array.isArray(item.aggregates) || item.aggregates.length === 0)
      invalid("AGGREGATES_REQUIRED", `${at}.aggregates`);
    const names = new Set<string>();
    item.aggregates.forEach((raw, index) => {
      const path = `${at}.aggregates[${index}]`;
      const aggregate = object(raw, path);
      exact(aggregate, ["fn", "field", "as"], path);
      if (!VIEW_AGGREGATE_FNS.includes(aggregate.fn as ViewAggregateFn))
        invalid("UNKNOWN_AGGREGATE", `${path}.fn`);
      if (aggregate.fn === "applied" && aggregate.field !== undefined)
        invalid("AGGREGATE_FIELD_NOT_ALLOWED", `${path}.field`);
      else if (aggregate.field !== undefined)
        dataFieldPath(aggregate.field, `${path}.field`);
      else if (aggregate.fn !== "count" && aggregate.fn !== "applied")
        invalid("AGGREGATE_FIELD_REQUIRED", `${path}.field`);
      const name = string(aggregate.as, `${path}.as`);
      if (names.has(name)) invalid("DUPLICATE_AGGREGATE_NAME", `${path}.as`);
      names.add(name);
    });
  }
  if (item.sort !== undefined) {
    // (ADR-315 Phase 2 — a list of entries, at least one: no sort is no `sort`.)
    if (!Array.isArray(item.sort) || !item.sort.length)
      invalid("INVALID_SORT_LIST", `${at}.sort`);
    (item.sort as unknown[]).forEach((raw, index) => {
      const path = `${at}.sort[${index}]`;
      const sort = object(raw, path);
      if (sort.variableId !== undefined) {
        exact(sort, ["variableId"], path);
        const variableId = id(sort.variableId, "", `${path}.variableId`);
        if (
          !variableId.startsWith("project:stateVariable:") &&
          !variableId.startsWith("data:variable:")
        )
          invalid("INVALID_VARIABLE_REF", `${path}.variableId`);
      } else {
        exact(sort, ["field", "direction", "empty"], path);
        dataFieldPath(sort.field, `${path}.field`);
        if (sort.direction !== "ascending" && sort.direction !== "descending")
          invalid("INVALID_SORT_DIRECTION", `${path}.direction`);
        if (
          sort.empty !== undefined &&
          sort.empty !== "first" &&
          sort.empty !== "last"
        )
          invalid("INVALID_SORT_EMPTY", `${path}.empty`);
      }
    });
  }
  return item;
}
function nonnegative(value: unknown, at: string): void {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0)
    invalid("NONNEGATIVE_NUMBER_REQUIRED", at);
}
function columns(value: unknown, at: string): void {
  if (value === "auto") return;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1)
    invalid("INVALID_COLUMNS", at);
}
function pageLayout(value: unknown, at: string): void {
  const layout = object(value, at);
  exact(
    layout,
    ["direction", "gap", "columns", "autoFitZoom", "breakpoints"],
    at,
  );
  if (
    layout.direction !== undefined &&
    !["auto", "vertical", "horizontal"].includes(layout.direction as string)
  )
    invalid("INVALID_PAGE_DIRECTION", `${at}.direction`);
  if (layout.gap !== undefined) nonnegative(layout.gap, `${at}.gap`);
  if (layout.columns !== undefined) columns(layout.columns, `${at}.columns`);
  // ADR-274: the auto columns' fit zoom (%) — the Settings range 10 ~ 100 (user decision 2).
  if (
    layout.autoFitZoom !== undefined &&
    (typeof layout.autoFitZoom !== "number" ||
      !Number.isFinite(layout.autoFitZoom) ||
      layout.autoFitZoom < 10 ||
      layout.autoFitZoom > 100)
  )
    invalid("INVALID_AUTO_FIT_ZOOM", `${at}.autoFitZoom`);
  if (layout.breakpoints !== undefined)
    for (const [tier, raw] of Object.entries(
      object(layout.breakpoints, `${at}.breakpoints`),
    )) {
      if (!breakpointNames.has(tier))
        invalid("INVALID_BREAKPOINT", `${at}.breakpoints.${tier}`);
      const item = object(raw, `${at}.breakpoints.${tier}`);
      exact(item, ["gap", "columns"], `${at}.breakpoints.${tier}`);
      if (item.gap !== undefined)
        nonnegative(item.gap, `${at}.breakpoints.${tier}.gap`);
      if (item.columns !== undefined)
        columns(item.columns, `${at}.breakpoints.${tier}.columns`);
    }
}
function placementStyle(value: unknown, at: string): void {
  for (const [key, item] of Object.entries(object(value, at))) {
    if (!placementFields.has(key))
      invalid("INVALID_PLACEMENT_FIELD", `${at}.${key}`);
    if (
      key === "position" &&
      !["absolute", "static", "relative"].includes(item as string)
    )
      invalid("INVALID_PLACEMENT_POSITION", `${at}.${key}`);
    if (
      key !== "position" &&
      typeof item !== "string" &&
      (typeof item !== "number" || !Number.isFinite(item))
    )
      invalid("INVALID_PLACEMENT_VALUE", `${at}.${key}`);
  }
}
function placement(value: unknown, at: string): void {
  const item = object(value, at);
  exact(item, ["base", "breakpoints"], at);
  placementStyle(item.base, `${at}.base`);
  for (const [tier, style] of Object.entries(
    object(item.breakpoints, `${at}.breakpoints`),
  )) {
    if (!breakpointNames.has(tier))
      invalid("INVALID_BREAKPOINT", `${at}.breakpoints.${tier}`);
    placementStyle(style, `${at}.breakpoints.${tier}`);
  }
}
function guides(value: unknown, at: string): void {
  for (const [tier, raw] of Object.entries(object(value, at))) {
    if (!breakpointNames.has(tier))
      invalid("INVALID_BREAKPOINT", `${at}.${tier}`);
    if (!Array.isArray(raw)) invalid("ARRAY_REQUIRED", `${at}.${tier}`);
    const seen = new Set<string>();
    raw.forEach((value, index) => {
      const guide = object(value, `${at}.${tier}[${index}]`);
      exact(guide, ["id", "axis", "position"], `${at}.${tier}[${index}]`);
      const guideId = string(guide.id, `${at}.${tier}[${index}].id`);
      if (seen.has(guideId))
        invalid("DUPLICATE_ID", `${at}.${tier}[${index}].id`);
      seen.add(guideId);
      if (guide.axis !== "x" && guide.axis !== "y")
        invalid("INVALID_GUIDE_AXIS", `${at}.${tier}[${index}].axis`);
      if (
        typeof guide.position !== "number" ||
        !Number.isFinite(guide.position)
      )
        invalid("INVALID_GUIDE_POSITION", `${at}.${tier}[${index}].position`);
    });
  }
}

export function validateCatalogEntry(value: unknown): CatalogEntry {
  const item = object(value, "entry");
  const kind = item.kind as EntryKind;
  if (!entryKinds.has(kind)) invalid("UNKNOWN_ENTRY_KIND", "entry.kind");
  id(item.id, DATA_ENTRY_PREFIX[kind] ?? `project:${kind}:`, "entry.id");
  switch (kind) {
    case "project":
      exact(
        item,
        [
          "kind",
          "id",
          "name",
          "pageIds",
          "componentPageIds",
          "definitionIds",
          "overrideIds",
          "themeIds",
          "designSystemIds",
          "tokenIds",
          "stateVariableIds",
          "interactionIds",
          "assetIds",
          "viewIds",
          "collectionIds",
          "endpointIds",
          "apiServerIds",
          "projectVariableIds",
          "site",
          "activeThemeId",
          "pageLayout",
          "toastPlacement",
          "toastShapeId",
        ],
        "entry",
      );
      string(item.name, "entry.name");
      if (item.toastShapeId !== undefined)
        id(item.toastShapeId, "project:definition:", "entry.toastShapeId");
      for (const [key, prefix] of [
        ["pageIds", "project:page:"],
        ["definitionIds", "project:definition:"],
        ["overrideIds", "project:definitionOverride:"],
        ["themeIds", "project:theme:"],
        ["tokenIds", "project:token:"],
        ["stateVariableIds", "project:stateVariable:"],
        ["interactionIds", "project:interaction:"],
        ["assetIds", "project:asset:"],
      ] as const)
        list(item[key], prefix, `entry.${key}`);
      if (item.viewIds !== undefined)
        list(item.viewIds, "project:view:", "entry.viewIds");
      if (item.designSystemIds !== undefined)
        list(
          item.designSystemIds,
          "project:designSystem:",
          "entry.designSystemIds",
        );
      for (const [key, prefix] of [
        ["collectionIds", "data:collection:"],
        ["endpointIds", "data:endpoint:"],
        ["apiServerIds", "data:apiServer:"],
        ["projectVariableIds", "data:variable:"],
      ] as const)
        if (item[key] !== undefined) list(item[key], prefix, `entry.${key}`);
      if (item.site !== undefined) siteSettings(item.site, "entry.site");
      if (item.componentPageIds !== undefined)
        list(item.componentPageIds, "project:page:", "entry.componentPageIds");
      if (item.activeThemeId !== undefined)
        id(item.activeThemeId, "project:theme:", "entry.activeThemeId");
      if (item.pageLayout !== undefined)
        pageLayout(item.pageLayout, "entry.pageLayout");
      if (
        item.toastPlacement !== undefined &&
        !CATALOG_TOAST_PLACEMENTS.includes(
          item.toastPlacement as CatalogToastPlacement,
        )
      )
        invalid("INVALID_TOAST_PLACEMENT", "entry.toastPlacement");
      break;
    case "page":
      exact(
        item,
        [
          "kind",
          "id",
          "route",
          "name",
          "children",
          "placement",
          "guideEntries",
          "parentId",
          "meta",
          "originIds",
          "record",
        ],
        "entry",
      );
      if (item.meta !== undefined) pageMeta(item.meta, "entry.meta");
      if (item.record !== undefined) pageRecord(item.record, "entry.record");
      if (item.originIds !== undefined)
        list(item.originIds, "lib:definition:", "entry.originIds");
      string(item.route, "entry.route");
      if (item.parentId !== undefined)
        id(item.parentId, "project:page:", "entry.parentId");
      string(item.name, "entry.name");
      list(item.children, "project:node:", "entry.children");
      if (item.placement !== undefined)
        placement(item.placement, "entry.placement");
      if (item.guideEntries !== undefined)
        guides(item.guideEntries, "entry.guideEntries");
      break;
    case "definition":
      exact(
        item,
        [
          "kind",
          "id",
          "name",
          "mode",
          "accepts",
          "defaults",
          "visual",
          "stateRules",
          "bindingId",
          "templateRootId",
          "usage",
          "properties",
        ],
        "entry",
      );
      string(item.name, "entry.name");
      if (!["primitive", "composite", "native"].includes(item.mode as string))
        invalid("INVALID_DEFINITION_MODE", "entry.mode");
      if (
        item.usage !== undefined &&
        item.usage !== "component" &&
        item.usage !== "layout"
      )
        invalid("INVALID_DEFINITION_USAGE", "entry.usage");
      accepts(item.accepts, "entry.accepts");
      values(item.defaults, "entry.defaults");
      values(item.visual, "entry.visual", visualFields);
      stateRules(item.stateRules, "entry.stateRules");
      if (item.bindingId !== undefined)
        string(item.bindingId, "entry.bindingId");
      if (item.templateRootId !== undefined)
        id(item.templateRootId, "project:node:", "entry.templateRootId");
      if (
        (item.mode === "composite") !== (item.templateRootId !== undefined) ||
        (item.mode === "composite") === (item.bindingId !== undefined)
      )
        invalid("DEFINITION_EXECUTION_EXCLUSIVE", "entry");
      if (item.properties !== undefined) {
        // ADR-261 Decision 4: a component's properties (a composite component, not a layout).
        if (item.mode !== "composite" || item.usage === "layout")
          invalid("PROPERTIES_NOT_COMPONENT", "entry.properties");
        componentProperties(item.properties, "entry.properties");
      }
      break;
    case "definitionOverride":
      exact(
        item,
        [
          "kind",
          "id",
          "targetId",
          "defaults",
          "visual",
          "stateRules",
          "templateRootId",
          "templateMap",
        ],
        "entry",
      );
      id(item.targetId, "lib:definition:", "entry.targetId");
      writes(item.defaults, "entry.defaults");
      writes(item.visual, "entry.visual", visualFields);
      stateRules(item.stateRules, "entry.stateRules");
      // ADR-282: an unlocked origin's template copy and its library → copy map, together.
      if (
        (item.templateRootId === undefined) !==
        (item.templateMap === undefined)
      )
        invalid("INVALID_ORIGIN_TEMPLATE_ROOT", "entry.templateRootId");
      if (item.templateRootId !== undefined) {
        id(item.templateRootId, "project:node:", "entry.templateRootId");
        const map = object(item.templateMap, "entry.templateMap");
        for (const [key, value] of Object.entries(map)) {
          id(key, "lib:template:", "entry.templateMap");
          id(value, "project:node:", `entry.templateMap.${key}`);
        }
      }
      break;
    case "node": {
      exact(
        item,
        [
          "kind",
          "id",
          "name",
          "definitionId",
          "children",
          "props",
          "visual",
          "sizing",
          "stateRules",
          "fixedPartOf",
          "textsOf",
          "descendantOverrides",
          "binding",
          "repeat",
          "rowDisplay",
          "pagesOf",
          "columnsOf",
          "filtersOf",
          "slot",
          "regions",
          "placeholder",
          "enabled",
          "layout",
          "fills",
          "fillSizing",
          "responsive",
          "visibility",
          "themeOverride",
          "metadata",
          "presentWhen",
          "presentWith",
          "showWhen",
          "displayState",
          "originOf",
        ],
        "entry",
      );
      presentWhen(item.presentWhen, "entry.presentWhen");
      presentWith(item.presentWith, "entry.presentWith");
      if (item.repeat !== undefined && item.repeat !== true)
        invalid("REPEAT_TRUE", "entry.repeat");
      if (item.rowDisplay !== undefined)
        rowDisplay(item.rowDisplay, "entry.rowDisplay");
      if (item.fixedPartOf !== undefined)
        id(item.fixedPartOf, "lib:template:", "entry.fixedPartOf");
      if (typeof item.textsOf === "string")
        id(item.textsOf, "lib:template:", "entry.textsOf");
      else if (item.textsOf !== undefined)
        for (const [key, raw] of Object.entries(
          object(item.textsOf, "entry.textsOf"),
        )) {
          const at = `entry.textsOf.${key}`;
          const link = object(raw, at);
          exact(link, ["template", "key", "fixed"], at);
          if (link.fixed !== undefined && link.fixed !== true)
            invalid("TEXT_LINK_FIXED", `${at}.fixed`);
          id(link.template, "lib:template:", `${at}.template`);
          string(link.key, `${at}.key`);
        }
      if (item.pagesOf !== undefined)
        id(item.pagesOf, "project:node:", "entry.pagesOf");
      if (item.columnsOf !== undefined)
        id(item.columnsOf, "project:node:", "entry.columnsOf");
      if (item.filtersOf !== undefined) {
        // (ADR-320: a list of node ids, each once — an empty list is written as no field.)
        const targets = item.filtersOf as unknown;
        if (!Array.isArray(targets) || !targets.length)
          invalid("FILTER_TARGETS", "entry.filtersOf");
        (targets as unknown[]).forEach((target, at) =>
          id(target, "project:node:", `entry.filtersOf.${at}`),
        );
        if (
          new Set(targets as unknown[]).size !== (targets as unknown[]).length
        )
          invalid("FILTER_TARGETS", "entry.filtersOf");
      }
      if (
        item.originOf !== undefined &&
        !/^(lib|project):definition:[A-Za-z0-9][A-Za-z0-9_-]*$/.test(
          String(item.originOf),
        )
      )
        invalid("INVALID_ID", "entry.originOf");
      showWhen(item.showWhen, "entry.showWhen");
      if (
        item.displayState !== undefined &&
        !DISPLAY_STATE_NAMES.includes(item.displayState as DisplayStateName)
      )
        invalid("DISPLAY_STATE_UNKNOWN", "entry.displayState");
      if (item.metadata !== undefined) {
        const metadata = object(item.metadata, "entry.metadata");
        exact(metadata, ["htmlId", "className", "ariaLabel"], "entry.metadata");
        for (const key of ["className", "ariaLabel"] as const)
          if (
            metadata[key] !== undefined &&
            (typeof metadata[key] !== "string" || !String(metadata[key]).trim())
          )
            invalid("INVALID_METADATA", `entry.metadata.${key}`);
        if (
          metadata.htmlId !== undefined &&
          (typeof metadata.htmlId !== "string" ||
            !/^[^\s]+$/.test(metadata.htmlId))
        )
          invalid("INVALID_HTML_ID", "entry.metadata.htmlId");
      }
      if (item.layout !== undefined) layoutWrites(item.layout, "entry.layout");
      if (item.fills !== undefined) fillLayers(item.fills, "entry.fills");
      if (item.fillSizing !== undefined)
        fillSizing(item.fillSizing, "entry.fillSizing");
      if (item.responsive !== undefined)
        responsiveLayers(item.responsive, "entry.responsive");
      if (item.visibility !== undefined)
        visibility(item.visibility, "entry.visibility");
      if (item.themeOverride !== undefined)
        themeOverride(item.themeOverride, "entry.themeOverride");
      if (item.enabled !== undefined && typeof item.enabled !== "boolean")
        invalid("ENABLED_BOOLEAN", "entry.enabled");
      const definitionId = id(item.definitionId, "", "entry.definitionId");
      if (
        !definitionId.startsWith("lib:definition:") &&
        !definitionId.startsWith("project:definition:")
      )
        invalid("DEFINITION_ID_REQUIRED", "entry.definitionId");
      list(item.children, "project:node:", "entry.children");
      writes(item.props, "entry.props");
      writes(item.visual, "entry.visual", visualFields);
      writes(item.sizing, "entry.sizing", sizingFields, true);
      if (item.stateRules !== undefined)
        stateRules(item.stateRules, "entry.stateRules");
      if (!Array.isArray(item.descendantOverrides))
        invalid("ARRAY_REQUIRED", "entry.descendantOverrides");
      item.descendantOverrides.forEach((entry, index) =>
        descendant(entry, `entry.descendantOverrides[${index}]`),
      );
      const addresses = item.descendantOverrides.map((entry) =>
        JSON.stringify((entry as Record<string, unknown>).address),
      );
      if (addresses.length !== new Set(addresses).size)
        invalid("DUPLICATE_DESCENDANT_ADDRESS", "entry.descendantOverrides");
      if (item.binding !== undefined) binding(item.binding, "entry.binding");
      if (item.slot !== undefined) {
        const slot = object(item.slot, "entry.slot");
        exact(slot, ["name", "required", "suggested"], "entry.slot");
        string(slot.name, "entry.slot.name");
        if (typeof slot.required !== "boolean")
          invalid("SLOT_REQUIRED_BOOLEAN", "entry.slot.required");
        // ADR-261 Decision 3: suggested components — definition ids, each once.
        if (slot.suggested !== undefined) {
          if (!Array.isArray(slot.suggested))
            invalid("ARRAY_REQUIRED", "entry.slot.suggested");
          const seen = new Set<string>();
          for (const [index, id] of (slot.suggested as unknown[]).entries()) {
            const at = `entry.slot.suggested[${index}]`;
            const value = string(id, at);
            if (
              !value.startsWith("project:definition:") &&
              !value.startsWith("lib:definition:")
            )
              invalid("DEFINITION_ID_REQUIRED", at);
            if (seen.has(value)) invalid("DUPLICATE_SUGGESTION", at);
            seen.add(value);
          }
        }
      }
      if (item.name !== undefined) string(item.name, "entry.name");
      if (item.regions !== undefined) {
        if (!Array.isArray(item.regions))
          invalid("ARRAY_REQUIRED", "entry.regions");
        const names = new Set<string>();
        for (const [index, raw] of item.regions.entries()) {
          const region = object(raw, `entry.regions[${index}]`);
          exact(region, ["name", "required"], `entry.regions[${index}]`);
          const name = string(region.name, `entry.regions[${index}].name`);
          if (names.has(name)) invalid("DUPLICATE_REGION", name);
          names.add(name);
          if (typeof region.required !== "boolean")
            invalid("REGION_REQUIRED_BOOLEAN", name);
        }
      }
      if (
        item.placeholder !== undefined &&
        typeof item.placeholder !== "boolean"
      )
        invalid("PLACEHOLDER_BOOLEAN_REQUIRED", "entry.placeholder");
      break;
    }
    case "theme": {
      exact(item, ["kind", "id", "name", "tokenIds", "preset"], "entry");
      string(item.name, "entry.name");
      list(item.tokenIds, "project:token:", "entry.tokenIds");
      const preset = object(item.preset, "entry.preset");
      exact(
        preset,
        [
          ...Object.keys(presetValues),
          "suggestedPalette",
          "colorModel",
          "designSystem",
        ],
        "entry.preset",
      );
      // ADR-345 — 모양만 (비지 않은 글자, 기본 id 는 부재로). 모르는 id 는 명령이 거절한다: Preview 는
      //   한 벌을 받기 전에 문서를 검증하고 Publish 는 한 벌을 받지 않는다 — 읽는 쪽은 기본으로 그린다.
      if (
        Object.hasOwn(preset, "designSystem") &&
        (typeof preset.designSystem !== "string" ||
          !preset.designSystem ||
          preset.designSystem === DEFAULT_DESIGN_SYSTEM_ID)
      )
        invalid("INVALID_THEME_PRESET", "entry.preset.designSystem");
      // ADR-344 — 키가 있다면 알려진 세대의 글자만 (null · 오타 · 미지원 값을 기존 모델로 보지 않는다).
      if (
        Object.hasOwn(preset, "colorModel") &&
        !isThemeColorModel(preset.colorModel)
      )
        invalid("INVALID_THEME_PRESET", "entry.preset.colorModel");
      if (
        preset.suggestedPalette != null &&
        !isAppliedThemePalette(preset.suggestedPalette)
      )
        invalid("INVALID_THEME_PRESET", "entry.preset.suggestedPalette");
      for (const [key, allowed] of Object.entries(presetValues))
        if (!allowed.has(preset[key] as never))
          invalid("INVALID_THEME_PRESET", `entry.preset.${key}`);
      break;
    }
    case "designSystem": {
      // ADR-345 Phase 4 — 모양만: 닫힌 키 · 한 벌 id 의 글자 · 내장 id 예약. 값 검사 (`validateDesignSystem`)
      //   는 명령과 가져오기가 한다 — Preview · Publish 가 검증기를 첫 묶음에 싣지 않는다.
      exact(item, ["kind", "id", "definition"], "entry");
      const definition = object(item.definition, "entry.definition");
      if (
        typeof definition.id !== "string" ||
        !DESIGN_SYSTEM_ID_PATTERN.test(definition.id) ||
        RESERVED_DESIGN_SYSTEM_IDS.has(definition.id)
      )
        invalid("INVALID_DESIGN_SYSTEM_ID", "entry.definition.id");
      string(definition.name, "entry.definition.name");
      object(definition.tokens, "entry.definition.tokens");
      object(definition.rules, "entry.definition.rules");
      jsonValue(item.definition, "entry.definition");
      break;
    }
    case "token":
      exact(
        item,
        ["kind", "id", "name", "tokenType", "value", "source"],
        "entry",
      );
      string(item.name, "entry.name");
      if (!tokenTypes.has(item.tokenType as TokenType))
        invalid("INVALID_TOKEN_TYPE", "entry.tokenType");
      scalar(item.value, "entry.value");
      if (item.source !== "spec-token" && item.source !== "user-defined")
        invalid("INVALID_TOKEN_SOURCE", "entry.source");
      if (
        (item.tokenType === "number" || item.tokenType === "length") !==
        (typeof item.value === "number")
      )
        invalid("TOKEN_VALUE_TYPE", "entry.value");
      if (
        (item.tokenType === "color" || item.tokenType === "string") !==
        (typeof item.value === "string")
      )
        invalid("TOKEN_VALUE_TYPE", "entry.value");
      if (item.tokenType === "boolean" && typeof item.value !== "boolean")
        invalid("TOKEN_VALUE_TYPE", "entry.value");
      break;
    case "stateVariable": {
      exact(
        item,
        [
          "kind",
          "id",
          "ownerId",
          "name",
          "valueType",
          "defaultValue",
          "source",
          "input",
        ],
        "entry",
      );
      const owner = id(item.ownerId, "", "entry.ownerId");
      // ADR-294 — a component's input variable (owned by a template root — the graph checks).
      if (item.input !== undefined) {
        const input = object(item.input, "entry.input");
        exact(input, ["propertyKey"], "entry.input");
        const key = string(input.propertyKey, "entry.input.propertyKey");
        if (!COMPONENT_PROPERTY_KEY.test(key))
          invalid("INVALID_PROPERTY_KEY", "entry.input.propertyKey");
        if (item.source !== undefined || !owner.startsWith("project:node:"))
          invalid("INVALID_OWNER", "entry.ownerId");
      }
      if (
        !owner.startsWith("project:page:") &&
        !owner.startsWith("project:node:")
      )
        invalid("INVALID_OWNER", "entry.ownerId");
      string(item.name, "entry.name");
      if (item.source !== undefined) {
        // A named RAC state: page-owned, observing a node; keys are its one array kind.
        const source = object(item.source, "entry.source");
        exact(source, ["nodeId", "prop"], "entry.source");
        id(source.nodeId, "project:node:", "entry.source.nodeId");
        string(source.prop, "entry.source.prop");
        if (!owner.startsWith("project:page:"))
          invalid("INVALID_OWNER", "entry.ownerId");
        if (item.valueType === "string[]") {
          if (
            !Array.isArray(item.defaultValue) ||
            item.defaultValue.some((key: unknown) => typeof key !== "string")
          )
            invalid("DEFAULT_VALUE_TYPE", "entry.defaultValue");
          break;
        }
      }
      if (
        item.valueType === "selectionKeys" ||
        item.valueType === "autoFocus"
      ) {
        if (!catalogPropValueFits(item.defaultValue, item.valueType))
          invalid("DEFAULT_VALUE_TYPE", "entry.defaultValue");
        break;
      }
      // (A structured variable starts empty — `""`, a rule's reference fills it — or with a JSON
      //   value of its type, 2026-10-29.)
      if (item.valueType === "object" || item.valueType === "array") {
        const value = item.defaultValue;
        if (value !== "") {
          if (
            typeof value !== "object" ||
            value === null ||
            Array.isArray(value) !== (item.valueType === "array")
          )
            invalid("DEFAULT_VALUE_TYPE", "entry.defaultValue");
          else jsonValue(value, "entry.defaultValue");
        }
        break;
      }
      // (A date is an ISO text in RAC's shapes, or `""` — `state/dateValue.ts`.)
      if (item.valueType === "date") {
        if (!isDateValueText(item.defaultValue))
          invalid("DEFAULT_VALUE_TYPE", "entry.defaultValue");
        break;
      }
      if (!scalarValueTypes.has(item.valueType as ValueType))
        invalid("INVALID_VALUE_TYPE", "entry.valueType");
      scalar(item.defaultValue, "entry.defaultValue");
      if (typeof item.defaultValue !== item.valueType)
        invalid("DEFAULT_VALUE_TYPE", "entry.defaultValue");
      break;
    }
    case "interaction": {
      exact(
        item,
        ["kind", "id", "ownerId", "address", "trigger", "actions"],
        "entry",
      );
      id(item.ownerId, "project:node:", "entry.ownerId");
      if (item.address !== undefined) address(item.address, "entry.address");
      string(item.trigger, "entry.trigger");
      // ADR-284 Decision 8 — the Do list (one action = a list of one).
      if (!Array.isArray(item.actions) || item.actions.length === 0)
        invalid("ACTIONS_REQUIRED", "entry.actions");
      // (A toast's `onAction` holds its own Dos — S2 `ToastOptions.onAction` — checked the same way.)
      const validateAction = (raw: unknown, at: string): void => {
        const action = object(raw, at);
        if (action.opcode === "setState") {
          exact(action, ["opcode", "variableId", "op", "value"], `${at}`);
          const variableId = id(action.variableId, "", `${at}.variableId`);
          if (
            !variableId.startsWith("project:stateVariable:") &&
            !variableId.startsWith("data:variable:")
          )
            invalid("INVALID_VARIABLE_REF", `${at}.variableId`);
          if (
            !["set", "toggle", "increment", "reset"].includes(
              action.op as string,
            )
          )
            invalid("INVALID_STATE_OP", `${at}.op`);
          if (action.op === "set") scalar(action.value, `${at}.value`);
          if (
            action.op === "increment" &&
            action.value !== undefined &&
            (typeof action.value !== "number" || !Number.isFinite(action.value))
          )
            invalid("STATE_INCREMENT_NUMBER", `${at}.value`);
          if (action.op === "reset" && action.value !== undefined)
            invalid("STATE_VALUE_NOT_ALLOWED", `${at}.value`);
          // (ADR-284 Phase 6 — a toggle's value: the text a text variable toggles to.)
          if (
            action.op === "toggle" &&
            action.value !== undefined &&
            typeof action.value !== "string"
          )
            invalid("STATE_TOGGLE_TEXT", `${at}.value`);
        } else if (action.opcode === "navigate") {
          exact(action, ["opcode", "pageId"], `${at}`);
          id(action.pageId, "project:page:", `${at}.pageId`);
        } else if (action.opcode === "invokeCollectionAction") {
          exact(action, ["opcode", "collectionId", "actionId", "value"], at);
          id(action.collectionId, "data:collection:", `${at}.collectionId`);
          string(action.actionId, `${at}.actionId`);
          if (action.value !== undefined) scalar(action.value, `${at}.value`);
        } else if (action.opcode === "callEndpoint") {
          exact(action, ["opcode", "endpointId", "body"], `${at}`);
          id(action.endpointId, "data:endpoint:", `${at}.endpointId`);
          // (`scalar` refuses `undefined` — a rule without a body is the shape stored before, ADR-281.)
          if (action.body !== undefined) scalar(action.body, `${at}.body`);
        } else if (action.opcode === "append") {
          exact(
            action,
            ["opcode", "collectionId", "value", "parentKey"],
            `${at}`,
          );
          id(action.collectionId, "data:collection:", `${at}.collectionId`);
          if (action.value !== undefined) scalar(action.value, `${at}.value`);
          if (action.parentKey !== undefined)
            scalar(action.parentKey, `${at}.parentKey`);
        } else if (action.opcode === "update") {
          exact(
            action,
            ["opcode", "collectionId", "key", "value", "field"],
            `${at}`,
          );
          id(action.collectionId, "data:collection:", `${at}.collectionId`);
          if (action.key !== undefined) scalar(action.key, `${at}.key`);
          if (action.value !== undefined) scalar(action.value, `${at}.value`);
          if (action.field !== undefined)
            id(action.field, "data:field:", `${at}.field`);
        } else if (action.opcode === "insert") {
          exact(
            action,
            ["opcode", "collectionId", "index", "value", "parentKey"],
            `${at}`,
          );
          id(action.collectionId, "data:collection:", `${at}.collectionId`);
          if (action.index !== undefined) scalar(action.index, `${at}.index`);
          if (action.value !== undefined) scalar(action.value, `${at}.value`);
          if (action.parentKey !== undefined)
            scalar(action.parentKey, `${at}.parentKey`);
        } else if (
          action.opcode === "insertBefore" ||
          action.opcode === "insertAfter"
        ) {
          exact(action, ["opcode", "collectionId", "key", "value"], `${at}`);
          id(action.collectionId, "data:collection:", `${at}.collectionId`);
          if (action.key !== undefined) scalar(action.key, `${at}.key`);
          if (action.value !== undefined) scalar(action.value, `${at}.value`);
        } else if (action.opcode === "prepend") {
          exact(
            action,
            ["opcode", "collectionId", "value", "parentKey"],
            `${at}`,
          );
          id(action.collectionId, "data:collection:", `${at}.collectionId`);
          if (action.value !== undefined) scalar(action.value, `${at}.value`);
          if (action.parentKey !== undefined)
            scalar(action.parentKey, `${at}.parentKey`);
        } else if (action.opcode === "move") {
          exact(
            action,
            ["opcode", "collectionId", "key", "toIndex", "toParentKey"],
            `${at}`,
          );
          id(action.collectionId, "data:collection:", `${at}.collectionId`);
          if (action.key !== undefined) scalar(action.key, `${at}.key`);
          if (action.toIndex !== undefined)
            scalar(action.toIndex, `${at}.toIndex`);
          if (action.toParentKey !== undefined)
            scalar(action.toParentKey, `${at}.toParentKey`);
        } else if (
          action.opcode === "moveBefore" ||
          action.opcode === "moveAfter"
        ) {
          exact(
            action,
            ["opcode", "collectionId", "key", "keys", "dropPosition"],
            `${at}`,
          );
          id(action.collectionId, "data:collection:", `${at}.collectionId`);
          if (action.key !== undefined) scalar(action.key, `${at}.key`);
          if (action.keys !== undefined) scalar(action.keys, `${at}.keys`);
          if (action.dropPosition !== undefined)
            scalar(action.dropPosition, `${at}.dropPosition`);
        } else if (
          action.opcode === "reload" ||
          action.opcode === "loadMore" ||
          action.opcode === "removeSelectedItems"
        ) {
          exact(action, ["opcode", "collectionId"], `${at}`);
          id(action.collectionId, "data:collection:", `${at}.collectionId`);
        } else if (action.opcode === "saveChanges") {
          // ADR-324 — a save, or a rows' choice (`scope`).
          exact(action, ["opcode", "collectionId", "scope"], `${at}`);
          id(action.collectionId, "data:collection:", `${at}.collectionId`);
          if (
            action.scope !== undefined &&
            action.scope !== "conflicts" &&
            action.scope !== "link" &&
            action.scope !== "pending"
          )
            invalid("INVALID_SAVE_SCOPE", `${at}.scope`);
        } else if (action.opcode === "discardChanges") {
          // ADR-324 — the rows' keys (absent = every change) · the conflicted rows (`scope`).
          exact(action, ["opcode", "collectionId", "keys", "scope"], `${at}`);
          id(action.collectionId, "data:collection:", `${at}.collectionId`);
          if (action.keys !== undefined) scalar(action.keys, `${at}.keys`);
          if (
            action.scope !== undefined &&
            action.scope !== "conflicts" &&
            action.scope !== "pending"
          )
            invalid("INVALID_SAVE_SCOPE", `${at}.scope`);
        } else if (action.opcode === "setFilterText") {
          exact(action, ["opcode", "collectionId", "value"], `${at}`);
          id(action.collectionId, "data:collection:", `${at}.collectionId`);
          if (action.value !== undefined) scalar(action.value, `${at}.value`);
        } else if (action.opcode === "remove") {
          exact(action, ["opcode", "collectionId", "keys"], `${at}`);
          id(action.collectionId, "data:collection:", `${at}.collectionId`);
          if (action.keys !== undefined) scalar(action.keys, `${at}.keys`);
        } else if (action.opcode === "toast") {
          exact(
            action,
            [
              "opcode",
              "message",
              "variant",
              "timeout",
              "actionLabel",
              "shouldCloseOnAction",
              "onAction",
            ],
            `${at}`,
          );
          string(action.message, `${at}.message`);
          // S2: the action button needs its label; `onAction` · `shouldCloseOnAction` go with it.
          if (action.actionLabel !== undefined)
            string(action.actionLabel, `${at}.actionLabel`);
          else if (
            action.onAction !== undefined ||
            action.shouldCloseOnAction !== undefined
          )
            invalid("TOAST_ACTION_LABEL_REQUIRED", `${at}.actionLabel`);
          // (S2 `addToast`: an actionable toast is never auto dismissed — WCAG 2.2.1.)
          if (action.actionLabel !== undefined && action.timeout !== undefined)
            invalid("INVALID_TOAST_TIMEOUT", `${at}.timeout`);
          if (action.shouldCloseOnAction !== undefined)
            boolean(action.shouldCloseOnAction, `${at}.shouldCloseOnAction`);
          if (action.onAction !== undefined) {
            if (!Array.isArray(action.onAction) || action.onAction.length === 0)
              invalid("ACTIONS_REQUIRED", `${at}.onAction`);
            for (const [index, nested] of (
              action.onAction as unknown[]
            ).entries())
              validateAction(nested, `${at}.onAction[${index}]`);
          }
          if (
            action.variant !== undefined &&
            !CATALOG_TOAST_VARIANTS.includes(
              action.variant as CatalogToastVariant,
            )
          )
            invalid("INVALID_TOAST_VARIANT", `${at}.variant`);
          if (
            action.timeout !== undefined &&
            !(
              typeof action.timeout === "number" &&
              Number.isInteger(action.timeout) &&
              action.timeout > 0
            )
          )
            invalid("INVALID_TOAST_TIMEOUT", `${at}.timeout`);
        } else if (action.opcode === "emit") {
          exact(action, ["opcode", "propertyKey", "value"], `${at}`);
          const key = string(action.propertyKey, `${at}.propertyKey`);
          if (!COMPONENT_PROPERTY_KEY.test(key))
            invalid("INVALID_PROPERTY_KEY", `${at}.propertyKey`);
          if (action.value !== undefined) scalar(action.value, `${at}.value`);
        } else if (action.opcode === "capability") {
          exact(action, ["opcode", "target", "capabilityId", "value"], `${at}`);
          nodeRef(action.target, `${at}.target`, "TARGET_REF_SHAPE", true);
          string(action.capabilityId, `${at}.capabilityId`);
          if (action.value !== undefined) {
            if (Array.isArray(action.value))
              action.value.forEach((value, index) =>
                scalar(value, `${at}.value[${index}]`),
              );
            else if (
              !catalogNumberRangeFits(action.value) &&
              // (ADR-309 — a date range Do's `{start, end}`.)
              !catalogDateRangeFits(action.value) &&
              // (ADR-320 Phase 5 — a filter bar's 「조건 넣기」 `{ field, op, value }`.)
              !catalogFilterDoConditionFits(action.value)
            )
              scalar(action.value, `${at}.value`);
          }
        } else invalid("UNKNOWN_ACTION_OPCODE", `${at}.opcode`);
      };
      for (const [actionIndex, raw] of item.actions.entries())
        validateAction(raw, `entry.actions[${actionIndex}]`);
      break;
    }
    case "collection": {
      // ADR-286 Decision 1 — a collection's definition (rows the author wrote, never API rows).
      exact(
        item,
        [
          "kind",
          "id",
          "name",
          "description",
          "schema",
          "mockData",
          "useMockData",
          "keyField",
          "titleField",
          "periods",
          "actions",
          "executionPolicy",
          "save",
          "system",
        ],
        "entry",
      );
      string(item.name, "entry.name");
      if (item.description !== undefined)
        text(item.description, "entry.description");
      dataFields(item.schema, "entry.schema");
      if (!Array.isArray(item.mockData))
        invalid("ARRAY_REQUIRED", "entry.mockData");
      if (item.mockData.length > CATALOG_COLLECTION_ROW_LIMIT)
        invalid("COLLECTION_ROW_LIMIT", "entry.mockData");
      item.mockData.forEach((row, index) => {
        object(row, `entry.mockData[${index}]`);
        jsonValue(row, `entry.mockData[${index}]`);
      });
      boolean(item.useMockData, "entry.useMockData");
      // ADR-337 — the Pages system collection's single-source rules (Decision 3); its id is its own.
      if (item.system === undefined && item.id === PAGES_SYSTEM_COLLECTION_ID)
        invalid("PAGES_SYSTEM_COLLECTION", "entry.id");
      if (item.system !== undefined) {
        if (item.system !== "pages") invalid("UNKNOWN_FIELD", "entry.system");
        const problem = pagesSystemEntryProblem(
          item as unknown as CollectionEntry,
        );
        if (problem) invalid(problem.code, problem.at);
      }
      // ADR-313 Decision 6 — the key field is one of the collection's own authored fields (by id).
      if (item.keyField !== undefined) {
        string(item.keyField, "entry.keyField");
        const keyField = (
          item.schema as readonly Record<string, unknown>[]
        ).find((field) => field.id === item.keyField);
        if (
          !keyField ||
          keyField.formula !== undefined ||
          keyField.rollup !== undefined ||
          keyField.limitPart !== undefined
        )
          invalid("KEY_FIELD_MISSING", "entry.keyField");
      }
      // ADR-341 Decision 3 — the title field is one of the collection's own top fields (by id), a
      //   value that names a row (not a list · an object · a reference · a page).
      if (item.titleField !== undefined) {
        const titleField = (
          item.schema as readonly Record<string, unknown>[]
        ).find((field) => field.id === item.titleField);
        if (
          typeof item.titleField !== "string" ||
          !titleField ||
          fieldTypeCannotName(titleField.type)
        )
          invalid("COLLECTION_TITLE_FIELD_INVALID", "entry.titleField");
      }
      if (item.actions !== undefined) {
        if (!Array.isArray(item.actions))
          invalid("ARRAY_REQUIRED", "entry.actions");
        const ids = new Set<string>();
        for (const action of item.actions) {
          // (zod 없는 모양 검사 — 데이터 편집 schema 와 같은 판정, `businessActionShape.test.ts`.)
          const parsed = readBusinessAction(action);
          if (!parsed) invalid("BUSINESS_ACTION_INVALID", "entry.actions");
          else {
            if (ids.has(parsed.id))
              invalid("BUSINESS_ACTION_DUPLICATE", "entry.actions");
            ids.add(parsed.id);
            // A business action names its fields by id — a key name or a removed field would refuse
            //   every run without saying why (the way `periods` refuse a missing field).
            const fieldIds = new Set(
              (item.schema as readonly Record<string, unknown>[]).map(
                (field) => field.id,
              ),
            );
            for (const ref of [
              ...(parsed.required ?? []),
              ...(parsed.allowed ? [parsed.allowed.field] : []),
            ])
              if (!fieldIds.has(ref.replace(/^data:field:/, "")))
                invalid("BUSINESS_ACTION_FIELD_MISSING", "entry.actions");
          }
        }
      }
      // ADR-343 Decision 4 — periods: unique ids, two of the collection's own top fields (by id),
      //   at most one `asOfServer` (the one the server's as-of parameter is filled from).
      if (item.periods !== undefined) {
        if (!Array.isArray(item.periods))
          invalid("ARRAY_REQUIRED", "entry.periods");
        const fieldIds = new Set(
          (item.schema as readonly Record<string, unknown>[]).map(
            (field) => field.id,
          ),
        );
        const periodIds = new Set<string>();
        let asOfServer = 0;
        item.periods.forEach((raw: unknown, index: number) => {
          const at = `entry.periods[${index}]`;
          const period = object(raw, at);
          exact(
            period,
            [
              "id",
              "start",
              "end",
              "endIncluded",
              "asOfServer",
              "dateOnly",
              "label",
            ],
            at,
          );
          const periodId = string(period.id, `${at}.id`);
          if (periodIds.has(periodId))
            invalid("PERIOD_ID_DUPLICATE", `${at}.id`);
          periodIds.add(periodId);
          for (const key of ["start", "end"] as const) {
            const fieldId = string(period[key], `${at}.${key}`).replace(
              /^data:field:/,
              "",
            );
            if (!fieldIds.has(fieldId))
              invalid("PERIOD_FIELD_MISSING", `${at}.${key}`);
          }
          for (const key of ["endIncluded", "asOfServer", "dateOnly"] as const)
            if (period[key] !== undefined && period[key] !== true)
              invalid("PERIOD_FLAG_TRUE", `${at}.${key}`);
          if (period.label !== undefined) text(period.label, `${at}.label`);
          if (period.asOfServer === true) asOfServer += 1;
        });
        if (asOfServer > 1)
          invalid("PERIOD_AS_OF_SERVER_DUPLICATE", "entry.periods");
      }
      if (item.executionPolicy !== undefined) {
        const policy = object(item.executionPolicy, "entry.executionPolicy");
        exact(policy, ["mode", "intervalSec"], "entry.executionPolicy");
        if (!["auto", "manual", "interval"].includes(policy.mode as string))
          invalid("INVALID_EXECUTION_POLICY", "entry.executionPolicy.mode");
        if (
          policy.intervalSec !== undefined &&
          (!Number.isInteger(policy.intervalSec) ||
            (policy.intervalSec as number) <= 0)
        )
          invalid(
            "INVALID_EXECUTION_POLICY",
            "entry.executionPolicy.intervalSec",
          );
      }
      if (item.save !== undefined)
        collectionSave(
          item.save,
          item.schema as readonly Record<string, unknown>[],
          item.keyField,
        );
      break;
    }
    case "apiServer": {
      // ADR-356 — where the endpoints send; the environment file reads the same address rules.
      exact(
        item,
        ["kind", "id", "name", "key", "baseUrl", "credentials"],
        "entry",
      );
      string(item.name, "entry.name");
      if (!isApiServerKey(item.key))
        invalid("INVALID_API_SERVER_KEY", "entry.key");
      text(item.baseUrl, "entry.baseUrl");
      if (apiServerAddressProblem(item.baseUrl as string))
        invalid("INVALID_API_SERVER_ADDRESS", "entry.baseUrl");
      if (!API_CREDENTIALS.includes(item.credentials as ApiCredentials))
        invalid("INVALID_API_CREDENTIALS", "entry.credentials");
      break;
    }
    case "endpoint": {
      // ADR-286 Decision 1 — the request · response · server run (secret names only).
      exact(
        item,
        [
          "kind",
          "id",
          "name",
          "description",
          "method",
          "serverId",
          "path",
          "headers",
          "queryParams",
          "bodyType",
          "bodyTemplate",
          "responseMapping",
          "querySerialization",
          "auth",
          "targetCollectionId",
          "executionMode",
          "serverConfig",
          "timeout",
          "retryCount",
          "uploadDryRun",
        ],
        "entry",
      );
      string(item.name, "entry.name");
      if (item.description !== undefined)
        text(item.description, "entry.description");
      if (
        !["GET", "POST", "PUT", "DELETE", "PATCH"].includes(
          item.method as string,
        )
      )
        invalid("INVALID_METHOD", "entry.method");
      id(item.serverId, "data:apiServer:", "entry.serverId");
      text(item.path, "entry.path");
      for (const key of ["headers", "queryParams"] as const) {
        if (!Array.isArray(item[key]))
          invalid("ARRAY_REQUIRED", `entry.${key}`);
        (item[key] as unknown[]).forEach((row, index) => {
          object(row, `entry.${key}[${index}]`);
          jsonValue(row, `entry.${key}[${index}]`);
        });
      }
      if (
        !["json", "form-data", "x-www-form-urlencoded", "none"].includes(
          item.bodyType as string,
        )
      )
        invalid("INVALID_BODY_TYPE", "entry.bodyType");
      if (item.bodyTemplate !== undefined)
        text(item.bodyTemplate, "entry.bodyTemplate");
      const mapping = object(item.responseMapping, "entry.responseMapping");
      text(mapping.dataPath, "entry.responseMapping.dataPath");
      jsonValue(mapping, "entry.responseMapping");
      for (const key of ["querySerialization", "serverConfig"] as const)
        if (item[key] !== undefined) {
          object(item[key], `entry.${key}`);
          jsonValue(item[key], `entry.${key}`);
        }
      if (item.auth !== undefined) {
        // The Auth tab's preset: its kind and the names it wrote (never a secret's value).
        const auth = object(item.auth, "entry.auth");
        const type = auth.type as string;
        if (!["none", "bearer", "basic", "apiKey"].includes(type))
          invalid("INVALID_AUTH_TYPE", "entry.auth.type");
        exact(
          auth,
          type === "none"
            ? ["type"]
            : type === "apiKey"
              ? ["type", "in", "name", "secretName"]
              : ["type", "secretName"],
          "entry.auth",
        );
        if (type !== "none") text(auth.secretName, "entry.auth.secretName");
        if (type === "apiKey") {
          if (!["header", "query"].includes(auth.in as string))
            invalid("INVALID_AUTH_PLACE", "entry.auth.in");
          text(auth.name, "entry.auth.name");
        }
      }
      if (item.targetCollectionId !== undefined)
        id(
          item.targetCollectionId,
          "data:collection:",
          "entry.targetCollectionId",
        );
      if (!["client", "server"].includes(item.executionMode as string))
        invalid("INVALID_EXECUTION_MODE", "entry.executionMode");
      for (const key of ["timeout", "retryCount"] as const)
        if (item[key] !== undefined) nonnegative(item[key], `entry.${key}`);
      if (item.uploadDryRun !== undefined)
        boolean(item.uploadDryRun, "entry.uploadDryRun");
      break;
    }
    case "projectVariable": {
      // ADR-286 Decision 1 · 사용자 결정 3 — a project variable (apart from page · node variables).
      exact(
        item,
        [
          "kind",
          "id",
          "name",
          "valueType",
          "defaultValue",
          "persist",
          "validation",
        ],
        "entry",
      );
      string(item.name, "entry.name");
      if (
        ![
          "string",
          "number",
          "boolean",
          "date",
          "object",
          "array",
          "selectionKeys",
          "autoFocus",
        ].includes(item.valueType as string)
      )
        invalid("INVALID_VALUE_TYPE", "entry.valueType");
      if (item.defaultValue !== undefined)
        jsonValue(item.defaultValue, "entry.defaultValue");
      if (
        (item.valueType === "selectionKeys" ||
          item.valueType === "autoFocus") &&
        item.defaultValue !== undefined &&
        !catalogPropValueFits(item.defaultValue, item.valueType)
      )
        invalid("DEFAULT_VALUE_TYPE", "entry.defaultValue");
      if (
        item.valueType === "date" &&
        item.defaultValue !== undefined &&
        !isDateValueText(item.defaultValue)
      )
        invalid("DEFAULT_VALUE_TYPE", "entry.defaultValue");
      boolean(item.persist, "entry.persist");
      if (item.validation !== undefined) {
        object(item.validation, "entry.validation");
        jsonValue(item.validation, "entry.validation");
      }
      if (item.transform !== undefined) text(item.transform, "entry.transform");
      break;
    }
    case "view": {
      // ADR-284 Decision 1 — a shared view: a name, a source (a collection or another view).
      viewQuery(item, "entry", ["kind", "id", "name", "source"]);
      string(item.name, "entry.name");
      const source = object(item.source, "entry.source");
      if (source.viewId !== undefined) {
        exact(source, ["viewId"], "entry.source");
        id(source.viewId, "project:view:", "entry.source.viewId");
      } else {
        exact(source, ["collectionId"], "entry.source");
        id(
          source.collectionId,
          "data:collection:",
          "entry.source.collectionId",
        );
      }
      break;
    }
    case "asset":
      exact(
        item,
        ["kind", "id", "contentId", "mediaType", "byteLength", "filename"],
        "entry",
      );
      string(item.contentId, "entry.contentId");
      // ADR-235 content address: project files carry the bytes of every referenced asset.
      if (!/^asset:sha256-[0-9a-f]{64}$/.test(item.contentId as string))
        invalid("INVALID_ASSET_REF", "entry.contentId");
      string(item.mediaType, "entry.mediaType");
      string(item.filename, "entry.filename");
      if (
        typeof item.byteLength !== "number" ||
        !Number.isSafeInteger(item.byteLength) ||
        item.byteLength < 0
      )
        invalid("INVALID_ASSET_SIZE", "entry.byteLength");
  }
  return value as CatalogEntry;
}

export function validateCatalogDocument(value: unknown): CatalogDocument {
  const doc = object(value, "document");
  exact(
    doc,
    [
      "format",
      "schemaVersion",
      "libraryContractVersion",
      "revision",
      "projectId",
      "rootId",
      "entries",
    ],
    "document",
  );
  if (doc.format !== CATALOG_FORMAT)
    invalid("UNSUPPORTED_FORMAT", "document.format");
  if (doc.schemaVersion !== CATALOG_SCHEMA_VERSION)
    invalid("UNSUPPORTED_SCHEMA", "document.schemaVersion");
  if (doc.libraryContractVersion !== LIBRARY_CONTRACT_VERSION)
    invalid("UNSUPPORTED_LIBRARY_CONTRACT", "document.libraryContractVersion");
  if (
    typeof doc.revision !== "number" ||
    !Number.isSafeInteger(doc.revision) ||
    doc.revision < 0
  )
    invalid("INVALID_REVISION", "document.revision");
  id(doc.projectId, "project:project:", "document.projectId");
  if (doc.projectId !== doc.rootId)
    invalid("ROOT_PROJECT_MISMATCH", "document.rootId");
  const entries = object(doc.entries, "document.entries");
  for (const [key, entry] of Object.entries(entries)) {
    const parsed = validateCatalogEntry(entry);
    if (parsed.id !== key) invalid("ENTRY_KEY_MISMATCH", key);
  }
  return value as CatalogDocument;
}

export function validateLibraryDefinition(value: unknown): LibraryDefinition {
  const item = object(value, "library.definition");
  exact(
    item,
    [
      "id",
      "name",
      "mode",
      "accepts",
      "defaults",
      "visual",
      "propChoices",
      "propVisualRules",
      "stateRules",
      "layout",
      "conditionalRules",
      "partRules",
      "bindingId",
      "templateRootId",
      "ruleId",
      "bindingMaps",
    ],
    "library.definition",
  );
  bindingMaps(item, "library.definition.bindingMaps");
  id(item.id, "lib:definition:", "library.definition.id");
  string(item.name, "library.definition.name");
  if (!["primitive", "composite", "native"].includes(item.mode as string))
    invalid("INVALID_DEFINITION_MODE", "library.definition.mode");
  accepts(item.accepts, "library.definition.accepts");
  values(item.defaults, "library.definition.defaults");
  values(item.visual, "library.definition.visual", visualFields);
  if (item.propChoices !== undefined) {
    const choices = object(item.propChoices, "library.definition.propChoices");
    const accepted = object(item.accepts, "library.definition.accepts");
    for (const [prop, candidates] of Object.entries(choices)) {
      if (!accepted[prop] || !Array.isArray(candidates) || !candidates.length)
        invalid("INVALID_PROP_CHOICES", `library.definition.${prop}`);
      const seen = new Set<unknown>();
      for (const candidate of candidates) {
        scalar(candidate, `library.definition.propChoices.${prop}`);
        if (typeof candidate !== accepted[prop] || seen.has(candidate))
          invalid("INVALID_PROP_CHOICES", `library.definition.${prop}`);
        seen.add(candidate);
      }
      if (
        item.defaults &&
        prop in object(item.defaults, "library.definition.defaults")
      ) {
        const value = object(item.defaults, "library.definition.defaults")[
          prop
        ];
        if (typeof value !== "object" && !seen.has(value))
          invalid("PROP_CHOICE_MISMATCH", `library.definition.${prop}`);
      }
    }
  }
  if (item.propVisualRules !== undefined) {
    const rules = object(
      item.propVisualRules,
      "library.definition.propVisualRules",
    );
    const accepted = object(item.accepts, "library.definition.accepts");
    for (const [prop, options] of Object.entries(rules)) {
      if (
        !["string", "avatarSize", "avatarGroupSize"].includes(
          String(accepted[prop]),
        )
      )
        invalid("INVALID_VISUAL_RULE_PROP", `library.definition.${prop}`);
      const choices = object(
        options,
        `library.definition.propVisualRules.${prop}`,
      );
      for (const [choice, visual] of Object.entries(choices)) {
        if (!choice)
          invalid("EMPTY_VISUAL_RULE_CHOICE", `library.definition.${prop}`);
        values(
          visual,
          `library.definition.propVisualRules.${prop}.${choice}`,
          visualFields,
        );
      }
    }
  }
  stateRules(item.stateRules, "library.definition.stateRules");
  if (item.layout !== undefined)
    layoutValues(item.layout, "library.definition.layout");
  const acceptedProps = object(item.accepts, "library.definition.accepts");
  const propChoices =
    item.propChoices === undefined
      ? undefined
      : object(item.propChoices, "library.definition.propChoices");
  if (item.conditionalRules !== undefined) {
    if (!Array.isArray(item.conditionalRules))
      invalid("ARRAY_REQUIRED", "library.definition.conditionalRules");
    item.conditionalRules.forEach((raw, index) => {
      const at = `library.definition.conditionalRules[${index}]`;
      const rule = object(raw, at);
      exact(rule, ["when", "state", "visual", "layout", "layoutTokens"], at);
      layoutTokenUses(rule, at);
      propCondition(rule.when, `${at}.when`, acceptedProps, propChoices);
      if (!Object.keys(object(rule.when, `${at}.when`)).length && !rule.state)
        invalid("EMPTY_RULE_CONDITION", at);
      ruleOutput(rule, at);
    });
  }
  if (item.partRules !== undefined) {
    if (!Array.isArray(item.partRules))
      invalid("ARRAY_REQUIRED", "library.definition.partRules");
    item.partRules.forEach((raw, index) => {
      const at = `library.definition.partRules[${index}]`;
      const rule = object(raw, at);
      exact(
        rule,
        ["child", "when", "state", "visual", "layout", "layoutTokens"],
        at,
      );
      layoutTokenUses(rule, at);
      const child = object(rule.child, `${at}.child`);
      exact(child, ["definitionId", "props", "via", "viaProps"], `${at}.child`);
      id(child.definitionId, "lib:definition:", `${at}.child.definitionId`);
      if (child.via !== undefined)
        id(child.via, "lib:definition:", `${at}.child.via`);
      if (child.props !== undefined)
        propCondition(child.props, `${at}.child.props`, undefined, undefined);
      if (child.viaProps !== undefined) {
        if (child.via === undefined)
          invalid("VIA_REQUIRED", `${at}.child.viaProps`);
        propCondition(
          child.viaProps,
          `${at}.child.viaProps`,
          undefined,
          undefined,
        );
      }
      if (rule.when !== undefined)
        propCondition(rule.when, `${at}.when`, acceptedProps, propChoices);
      ruleOutput(rule, at, true);
    });
  }
  if (item.bindingId !== undefined)
    string(item.bindingId, "library.definition.bindingId");
  if (item.ruleId !== undefined) {
    string(item.ruleId, "library.definition.ruleId");
    if (item.mode === "composite")
      invalid("COMPOSITE_RULE_UNSUPPORTED", "library.definition.ruleId");
  }
  if (item.templateRootId !== undefined)
    id(
      item.templateRootId,
      "lib:template:",
      "library.definition.templateRootId",
    );
  if (
    (item.mode === "composite") !== (item.templateRootId !== undefined) ||
    (item.mode === "composite") === (item.bindingId !== undefined)
  )
    invalid("DEFINITION_EXECUTION_EXCLUSIVE", "library.definition");
  return value as LibraryDefinition;
}
/**
 * ADR-256 Decision 7 — `showWhen`: `{ all: [1 – 3 conditions], from? }`. A condition is a state key,
 * `{ not }`, or either with its own `from`; a state owner is `{ type }` or `{ ancestor: nodeId |
 * address | local }` (breakdown §1-1). Whether the owner exists and gives the key is the commands'
 * (an external document's broken reference reads as false — `catalogShowWhenHolds`).
 */
function showWhen(value: unknown, at: string): void {
  if (value === undefined) return;
  const data = object(value, at);
  exact(data, ["all", "from"], at);
  if (!Array.isArray(data.all) || data.all.length < 1 || data.all.length > 3)
    invalid("SHOW_WHEN_CONDITION_COUNT", `${at}.all`);
  const key = (item: unknown, where: string) => {
    if (!CATALOG_STATE_KEYS.includes(item as CatalogStateKey))
      invalid("SHOW_WHEN_KEY_UNKNOWN", where);
  };
  data.all.forEach((item, index) => {
    const where = `${at}.all[${index}]`;
    if (typeof item === "string") return key(item, where);
    const condition = object(item, where);
    exact(condition, ["key", "not", "from"], where);
    if ((condition.key === undefined) === (condition.not === undefined))
      invalid("SHOW_WHEN_CONDITION_SHAPE", where);
    if (condition.key !== undefined && condition.from === undefined)
      invalid("SHOW_WHEN_CONDITION_SHAPE", where);
    key(condition.key ?? condition.not, where);
    if (condition.from !== undefined)
      stateOwnerRef(condition.from, `${where}.from`);
  });
  if (data.from !== undefined) stateOwnerRef(data.from, `${at}.from`);
}
function stateOwnerRef(value: unknown, at: string): void {
  const data = object(value, at);
  if ("type" in data) {
    exact(data, ["type"], at);
    string(data.type, `${at}.type`);
    return;
  }
  exact(data, ["ancestor"], at);
  nodeRef(data.ancestor, `${at}.ancestor`, "STATE_OWNER_REF_SHAPE");
}
/**
 * ADR-283 Decision 1 — one stored place (`CatalogNodeRef`): exactly one of `nodeId` · `address` ·
 * `local`, shared by a state owner reference and a capability target. A capability target may
 * also be `{ unset: true }` (`allowUnset`).
 */
function nodeRef(
  value: unknown,
  at: string,
  code: string,
  allowUnset = false,
): void {
  const ref = object(value, at);
  const [form] = Object.keys(ref);
  if (Object.keys(ref).length !== 1) invalid(code, at);
  if (form === "nodeId") id(ref.nodeId, "project:node:", `${at}.nodeId`);
  else if (form === "address") address(ref.address, `${at}.address`);
  else if (form === "local") {
    const local = object(ref.local, `${at}.local`);
    exact(local, ["instances", "templatePath"], `${at}.local`);
    if (!Array.isArray(local.instances))
      invalid("ARRAY_REQUIRED", `${at}.local.instances`);
    if (!Array.isArray(local.templatePath) || local.templatePath.length === 0)
      invalid("TEMPLATE_PATH_REQUIRED", `${at}.local.templatePath`);
    for (const [index, item] of [
      ...local.instances,
      ...local.templatePath,
    ].entries()) {
      const text = id(item, "", `${at}.local[${index}]`);
      if (
        !text.startsWith("project:node:") &&
        !text.startsWith("lib:template:")
      )
        invalid("TEMPLATE_ID_REQUIRED", `${at}.local`);
    }
  } else if (form === "unset" && allowUnset) {
    if (ref.unset !== true) invalid(code, `${at}.unset`);
  } else invalid(code, at);
}
/** S2 체크리스트 §9.3 (contract 77) — `presentWith` names an origin prop (a binding key). */
function presentWith(value: unknown, at: string): void {
  if (
    value !== undefined &&
    (typeof value !== "string" || !/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(value))
  )
    invalid("PRESENT_WITH_KEY", at);
}
/**
 * S2 체크리스트 §9.3 (contract 77) — a composite's `bindingMaps`: each reads an accepted prop and
 * gives scalar values.
 */
function bindingMaps(item: Record<string, unknown>, at: string): void {
  if (item.bindingMaps === undefined) return;
  if (item.mode !== "composite") invalid("BINDING_MAPS_COMPOSITE", at);
  const accepted = object(item.accepts, "library.definition.accepts");
  for (const [key, raw] of Object.entries(object(item.bindingMaps, at))) {
    const map = object(raw, `${at}.${key}`);
    exact(
      map,
      ["from", "values", "otherwise", "sampleFollows"],
      `${at}.${key}`,
    );
    if (map.sampleFollows !== undefined && map.sampleFollows !== true)
      invalid("BINDING_MAP_SAMPLE_FOLLOWS", `${at}.${key}`);
    if (typeof map.from !== "string" || !accepted[map.from] || accepted[key])
      invalid("BINDING_MAP_FROM", `${at}.${key}`);
    for (const [choice, value] of Object.entries(
      object(map.values, `${at}.${key}.values`),
    ))
      scalar(value, `${at}.${key}.values.${choice}`);
    if (map.otherwise !== undefined)
      scalar(map.otherwise, `${at}.${key}.otherwise`);
  }
}
/** ADR-256 Decision 7 — `presentWhen` is one of the fixed value conditions. */
function presentWhen(value: unknown, at: string): void {
  if (
    value !== undefined &&
    !CATALOG_PRESENT_WHEN.includes(value as CatalogPresentWhen)
  )
    invalid("PRESENT_WHEN_UNKNOWN", at);
}
export function validateLibraryTemplate(value: unknown): LibraryTemplateNode {
  const item = object(value, "library.template");
  exact(
    item,
    [
      "id",
      "definitionId",
      "fixedPart",
      "children",
      "props",
      "localizedProps",
      "visual",
      "layout",
      "layoutTokens",
      "responsive",
      "slot",
      "enabled",
      "descendantPatches",
      "slotFills",
      "displayState",
      "stateRules",
      "presentWhen",
      "presentWith",
      "showWhen",
      "rowDisplay",
    ],
    "library.template",
  );
  // (ADR-334 — a list position's row display, kept by its owned copy: the Gantt's Table is virtual.)
  if (item.rowDisplay !== undefined)
    rowDisplay(item.rowDisplay, "library.template.rowDisplay");
  if (item.fixedPart !== undefined && item.fixedPart !== true)
    invalid("FIXED_PART_TRUE", "library.template.fixedPart");
  if (item.localizedProps !== undefined) {
    const at = "library.template.localizedProps";
    const props = object(item.props, "library.template.props");
    for (const [key, raw] of Object.entries(object(item.localizedProps, at))) {
      // (A text in other languages stands for a literal text prop the template has.)
      if (typeof props[key] !== "string")
        invalid("LOCALIZED_PROP_LITERAL", `${at}.${key}`);
      for (const [language, text] of Object.entries(
        object(raw, `${at}.${key}`),
      ))
        if (typeof text !== "string")
          invalid("STRING_REQUIRED", `${at}.${key}.${language}`);
    }
  }
  if (item.responsive !== undefined)
    for (const [breakpoint, raw] of Object.entries(
      object(item.responsive, "library.template.responsive"),
    )) {
      const at = `library.template.responsive.${breakpoint}`;
      if (breakpoint !== "tablet" && breakpoint !== "mobile")
        invalid("RESPONSIVE_BREAKPOINT", at);
      const layer = object(raw, at);
      exact(layer, ["visual", "layout"], at);
      if (layer.visual !== undefined)
        values(layer.visual, `${at}.visual`, visualFields);
      if (layer.layout !== undefined)
        layoutValues(layer.layout, `${at}.layout`);
    }
  presentWhen(item.presentWhen, "library.template.presentWhen");
  presentWith(item.presentWith, "library.template.presentWith");
  showWhen(item.showWhen, "library.template.showWhen");
  if (item.layout !== undefined)
    layoutValues(item.layout, "library.template.layout");
  layoutTokenUses(item, "library.template");
  if (item.stateRules !== undefined)
    stateRules(item.stateRules, "library.template.stateRules");
  if (
    item.displayState !== undefined &&
    !DISPLAY_STATE_NAMES.includes(item.displayState as DisplayStateName)
  )
    invalid("DISPLAY_STATE_UNKNOWN", "library.template.displayState");
  if (item.enabled !== undefined && typeof item.enabled !== "boolean")
    invalid("ENABLED_BOOLEAN", "library.template.enabled");
  if (item.descendantPatches !== undefined) {
    if (!Array.isArray(item.descendantPatches))
      invalid("ARRAY_REQUIRED", "library.template.descendantPatches");
    const paths = new Set<string>();
    item.descendantPatches.forEach((raw, index) => {
      const at = `library.template.descendantPatches[${index}]`;
      const patch = object(raw, at);
      exact(
        patch,
        ["templatePath", "props", "visual", "layout", "enabled"],
        at,
      );
      list(patch.templatePath, "lib:template:", `${at}.templatePath`);
      if (!(patch.templatePath as unknown[]).length)
        invalid("EMPTY_TEMPLATE_PATH", at);
      const key = JSON.stringify(patch.templatePath);
      if (paths.has(key)) invalid("DUPLICATE_DESCENDANT_ADDRESS", at);
      paths.add(key);
      if (patch.props !== undefined) values(patch.props, `${at}.props`);
      if (patch.visual !== undefined)
        values(patch.visual, `${at}.visual`, visualFields);
      if (patch.layout !== undefined)
        layoutValues(patch.layout, `${at}.layout`);
      if (patch.enabled !== undefined && typeof patch.enabled !== "boolean")
        invalid("ENABLED_BOOLEAN", `${at}.enabled`);
      if (
        patch.props === undefined &&
        patch.visual === undefined &&
        patch.layout === undefined &&
        patch.enabled === undefined
      )
        invalid("EMPTY_PATCH", at);
    });
  }
  if (item.slotFills !== undefined) {
    if (!Array.isArray(item.slotFills))
      invalid("ARRAY_REQUIRED", "library.template.slotFills");
    const paths = new Set<string>();
    item.slotFills.forEach((raw, index) => {
      const at = `library.template.slotFills[${index}]`;
      const fill = object(raw, at);
      exact(fill, ["templatePath", "childIds"], at);
      list(fill.templatePath, "lib:template:", `${at}.templatePath`);
      if (!(fill.templatePath as unknown[]).length)
        invalid("EMPTY_TEMPLATE_PATH", at);
      const key = JSON.stringify(fill.templatePath);
      if (paths.has(key)) invalid("DUPLICATE_DESCENDANT_ADDRESS", at);
      paths.add(key);
      list(fill.childIds, "lib:template:", `${at}.childIds`);
    });
  }
  id(item.id, "lib:template:", "library.template.id");
  const definitionId = id(
    item.definitionId,
    "",
    "library.template.definitionId",
  );
  if (!definitionId.startsWith("lib:definition:"))
    invalid("INVALID_DEFINITION_REF", "library.template.definitionId");
  list(item.children, "lib:template:", "library.template.children");
  values(item.props, "library.template.props");
  values(item.visual, "library.template.visual", visualFields);
  if (item.slot !== undefined) {
    const slot = object(item.slot, "library.template.slot");
    exact(slot, ["name", "required"], "library.template.slot");
    string(slot.name, "library.template.slot.name");
    if (typeof slot.required !== "boolean")
      invalid("SLOT_REQUIRED_BOOLEAN", "library.template.slot.required");
  }
  return value as LibraryTemplateNode;
}
export function validateLibraryToken(value: unknown): LibraryToken {
  const item = object(value, "library.token");
  exact(item, ["id", "tokenType", "value", "source", "ref"], "library.token");
  id(item.id, "lib:token:", "library.token.id");
  if (!tokenTypes.has(item.tokenType as TokenType))
    invalid("INVALID_TOKEN_TYPE", "library.token.tokenType");
  scalar(item.value, "library.token.value");
  if (
    (item.tokenType === "number" || item.tokenType === "length") !==
    (typeof item.value === "number")
  )
    invalid("TOKEN_VALUE_TYPE", "library.token.value");
  if (
    (item.tokenType === "color" || item.tokenType === "string") !==
    (typeof item.value === "string")
  )
    invalid("TOKEN_VALUE_TYPE", "library.token.value");
  if (item.tokenType === "boolean" && typeof item.value !== "boolean")
    invalid("TOKEN_VALUE_TYPE", "library.token.value");
  if (item.source !== "spec-token")
    invalid("INVALID_TOKEN_SOURCE", "library.token.source");
  if (
    item.ref !== undefined &&
    (typeof item.ref !== "string" || !/^\{[\w]+\.[^{}]+\}$/.test(item.ref))
  )
    invalid("INVALID_TOKEN_REF", "library.token.ref");
  return value as LibraryToken;
}
