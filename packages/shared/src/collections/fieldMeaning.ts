/**
 * ADR-341 — the one module that reads a data field's meaning (breakdown §4.3). Every consumer —
 * resolver · table state · filter bar · Chart input · Data grid · Code view · AI tools, and ADR-342 ·
 * 343 — calls these; none reads `options` · `numberFormat` · `unit` · `aggregate` · `role` ·
 * `visibility` · `filterable` · `titleField` itself (Phase 2 static gate). Pure, offline (HC1).
 *
 * Phase 1 holds the readers no later decision shapes; Phase 2 adds the title guess
 * (`collectionTitleFieldOf` — 사용자 결정 2), Phase 3 the shown value (`fieldDisplayOf` ·
 * `fieldToneOf` — 사용자 결정 3 · 8), Phase 4 the unit state, the aggregate refusal and the
 * aggregate's shown value (`unitStateOf` · `fieldAggregateRefusal` · `fieldAggregateDisplay` —
 * 사용자 결정 7 · 14) and the Chart aggregate (`fieldChartAggregateOf` — 12).
 */
import type {
  CatalogDataField,
  FieldAggregate,
  FieldOption,
  FieldOptionColor,
  FieldOptionTone,
  FieldUnit,
  FieldVisibility,
  NumberFormatValue,
} from "../catalog/document/types";
import { resolveField } from "./resolveBoundCollection";
import { fieldReferenceOf } from "./fieldReference";
import { derivedCellUnit } from "./derivedCellUnits";
import {
  FIELD_NUMERIC_AGGREGATES,
  FIELD_OPTION_COLORS,
  FIELD_OPTION_TONES,
  fieldOptionLabelText,
} from "../catalog/document/fieldMeaningValues";

/** The meaning part of a field — a schema element of any shape that carries it. */
export type FieldMeaningSource = Pick<
  CatalogDataField,
  | "id"
  | "key"
  | "type"
  | "formula"
  | "rollup"
  | "children"
  | "options"
  | "numberFormat"
  | "unit"
  | "aggregate"
  | "role"
  | "visibility"
  | "filterable"
  | "titleField"
  | "reference"
> & {
  /**
   * ADR-343 Decision 7 — a reference cell's path (`[reference field id, target field id]`): its
   * values belong to the rows the reference points at, one per row here — a sum of them counts a
   * target once for each row pointing at it.
   */
  readonly path?: readonly string[];
};

// ── choices ────────────────────────────────────────────────────────────────

export interface FieldOptionIndex {
  readonly options: readonly FieldOption[];
  /** value → its place in the order. */
  readonly rank: ReadonlyMap<string | number, number>;
}
const optionIndexes = new WeakMap<readonly FieldOption[], FieldOptionIndex>();

/** The field's choices and their value index (built once per choice list), or `undefined`. */
export function fieldOptionsOf(
  field: Pick<FieldMeaningSource, "options"> | undefined,
): FieldOptionIndex | undefined {
  const options = field?.options;
  if (!options?.length) return undefined;
  let index = optionIndexes.get(options);
  if (!index) {
    const rank = new Map<string | number, number>();
    options.forEach((option, at) => {
      if (!rank.has(option.value)) rank.set(option.value, at);
    });
    index = { options, rank };
    optionIndexes.set(options, index);
  }
  return index;
}

/** The choice a stored value is, or `undefined` (not a choice field · a value outside the choices). */
export function fieldOptionOf(
  field: FieldMeaningSource | undefined,
  value: unknown,
): FieldOption | undefined {
  const index = fieldOptionsOf(field);
  if (!index || (typeof value !== "string" && typeof value !== "number"))
    return undefined;
  const at = index.rank.get(value);
  return at === undefined ? undefined : index.options[at];
}

/** A value's place in the choice order — a value outside the choices sorts after them all. */
export function fieldOptionRankOf(
  field: FieldMeaningSource | undefined,
  value: unknown,
): number {
  const index = fieldOptionsOf(field);
  if (!index) return 0;
  if (typeof value !== "string" && typeof value !== "number")
    return index.options.length;
  return index.rank.get(value) ?? index.options.length;
}

/**
 * Decision 4 — a choice field's sort rank of a stored value (the choices' order; a value outside
 * them after them all; an empty value `NaN`; a list value by its least choice). `key` names the
 * order (the choice values in order) — a sort's kept ranks are another when it changes. Undefined =
 * not a choice field (the value's own order — as before).
 */
export function fieldOptionSortOf(field: FieldMeaningSource | undefined):
  | {
      readonly key: string;
      readonly rank: (value: unknown) => number;
    }
  | undefined {
  const index = fieldOptionsOf(field);
  if (!index) return undefined;
  const held = sortOrders.get(index);
  if (held) return held;
  const one = (value: unknown) =>
    typeof value === "string" || typeof value === "number"
      ? (index.rank.get(value) ?? index.options.length)
      : index.options.length;
  const made = {
    key: JSON.stringify(index.options.map((option) => option.value)),
    rank: (value: unknown): number => {
      if (Array.isArray(value)) {
        const items = value.filter((item) => item !== null && item !== "");
        return items.length ? Math.min(...items.map(one)) : Number.NaN;
      }
      return isBlank(value) ? Number.NaN : one(value);
    },
  };
  sortOrders.set(index, made);
  return made;
}
const sortOrders = new WeakMap<
  object,
  { readonly key: string; readonly rank: (value: unknown) => number }
>();

/**
 * Decision 4 — the choice order (the first choice = the least). A value outside the choices is
 * after them all (a sort's place); an aggregate (least · most · range) leaves those out and counts
 * them — `fieldOptionsCompared` answers which they are. ADR-343's rollup `max` · `min` reads this.
 */
export function compareOptionOrder(
  field: FieldMeaningSource | undefined,
  a: unknown,
  b: unknown,
): number {
  return fieldOptionRankOf(field, a) - fieldOptionRankOf(field, b);
}

/** The values an order aggregate can compare (the choices) and how many it leaves out. */
export function fieldOptionsCompared(
  field: FieldMeaningSource | undefined,
  values: readonly unknown[],
): { readonly kept: readonly unknown[]; readonly outside: number } {
  if (!fieldOptionsOf(field)) return { kept: values, outside: 0 };
  const kept: unknown[] = [];
  let outside = 0;
  for (const value of values) {
    if (isBlank(value)) continue;
    if (fieldOptionOf(field, value)) kept.push(value);
    else outside += 1;
  }
  return { kept, outside };
}

export type FieldOptionTextMatch =
  | { readonly option: FieldOption }
  | { readonly ambiguous: readonly [FieldOption, FieldOption] }
  | { readonly missing: true };

/**
 * Decision 4 · 사용자 결정 13 — a text (a paste · a fill · a typed cell) to the choice it names:
 * the choice whose value is the text, then the one whose label is (an active one before an
 * inactive one with the same label). One choice (or both the same) = it; two different choices =
 * `ambiguous` (the cell is skipped and counted — a list that passed the document check cannot have
 * it, a preview's candidates can); neither = `missing` (a value outside the choices).
 */
export function fieldOptionOfText(
  field: FieldMeaningSource | undefined,
  text: string,
): FieldOptionTextMatch {
  const index = fieldOptionsOf(field);
  if (!index) return { missing: true };
  const byValue = index.options.find((option) => String(option.value) === text);
  const labelled = index.options.filter(
    (option) => fieldOptionLabelText(option) === text,
  );
  const byLabel =
    labelled.find((option) => !option.inactive) ?? labelled[0] ?? undefined;
  if (byValue && byLabel && byValue !== byLabel)
    return { ambiguous: [byValue, byLabel] };
  const option = byValue ?? byLabel;
  return option ? { option } : { missing: true };
}

/** The choices new input offers: the active ones, and the current value's when it is inactive. */
export function fieldOptionsForInput(
  field: FieldMeaningSource | undefined,
  current?: unknown,
): readonly FieldOption[] {
  const index = fieldOptionsOf(field);
  if (!index) return [];
  return index.options.filter(
    (option) =>
      !option.inactive ||
      (current !== undefined &&
        (Array.isArray(current)
          ? current.includes(option.value)
          : current === option.value)),
  );
}

// ── tone · color → variant (breakdown §4.2) ───────────────────────────────

/** StatusLight takes the semantic five and 14 named colors; these five named colors map to a grade. */
const STATUS_LIGHT_NAMED_TO_TONE: Readonly<
  Partial<Record<FieldOptionColor, FieldOptionTone>>
> = {
  gray: "neutral",
  red: "negative",
  orange: "notice",
  green: "positive",
  blue: "informative",
};

/** The components a row value colors (ADR-343 adds Meter here — ProgressBar has no S2 `variant`). */
export const FIELD_VARIANT_TARGETS = ["Badge", "StatusLight"] as const;
export type FieldVariantTarget = (typeof FIELD_VARIANT_TARGETS)[number];
export const isFieldVariantTarget = (
  type: string,
): type is FieldVariantTarget =>
  (FIELD_VARIANT_TARGETS as readonly string[]).includes(type);

/**
 * Breakdown §4.2 — a choice's `color` (else `tone`) as the target component's S2 `variant`.
 * Undefined = neither (the node's own default variant).
 */
export function fieldVariantOf(
  target: FieldVariantTarget,
  tone: FieldOptionTone | undefined,
  color: FieldOptionColor | undefined,
): string | undefined {
  if (color) {
    if (target === "StatusLight")
      return STATUS_LIGHT_NAMED_TO_TONE[color] ?? color;
    return color;
  }
  return tone;
}

// ── number format · unit · aggregate ──────────────────────────────────────

/** Decision 6 — a number field's format and unit declaration (what an element reads when its own is empty). */
export function fieldNumberFormatOf(field: FieldMeaningSource | undefined): {
  readonly numberFormat?: NumberFormatValue;
  readonly unit?: FieldUnit;
} {
  if (!field || field.type !== "number") return {};
  return {
    ...(field.numberFormat ? { numberFormat: field.numberFormat } : {}),
    ...(field.unit ? { unit: field.unit } : {}),
  };
}

/** A Column's aggregate: its own when it names one (even 「none」), else its field's declared default. */
export function columnAggregateOf(
  columnAggregate: unknown,
  field: FieldMeaningSource | undefined,
): string | undefined {
  return typeof columnAggregate === "string" && columnAggregate !== ""
    ? columnAggregate
    : fieldAggregateOf(field);
}

/** Decision 6 — the default aggregate (a Column's 「Group aggregate」 · a totals row when empty). */
export function fieldAggregateOf(
  field: FieldMeaningSource | undefined,
): FieldAggregate | undefined {
  return field?.aggregate;
}

// ── unit state · aggregate refusal (사용자 결정 7 · 14) ─────────────────────

/** The aggregates that fold the numbers — 「수를 접는 집계」 (Decision 6): sum · mean · median · least · most · range. */
const FOLDING_AGGREGATES: ReadonlySet<string> = new Set<string>([
  ...FIELD_NUMERIC_AGGREGATES,
  "min",
  "max",
]);

/**
 * Decision 6 — the unit of a quantity's aggregate: `single` (one unit, proven), `mixed` (more than
 * one), `unknown` (anything else — the number is not shown, 사용자 결정 14).
 */
export type UnitState =
  | { readonly state: "single"; readonly unit: string }
  | { readonly state: "mixed" }
  | { readonly state: "unknown" };

const UNKNOWN_UNIT: UnitState = { state: "unknown" };

/** The unit field a quantity pairs with (`unit: { fieldId }`); undefined = not a paired quantity. */
export function unitFieldOf(
  field: FieldMeaningSource | undefined,
  fields: readonly FieldMeaningSource[],
): FieldMeaningSource | undefined {
  if (!field || field.type !== "number" || !field.unit) return undefined;
  const unit = field.unit;
  if (!("fieldId" in unit)) return undefined;
  return fields.find((item) => item.id === unit.fieldId);
}

function unitLabelOf(unitField: FieldMeaningSource, value: unknown): string {
  const option = fieldOptionOf(unitField, value);
  return option ? fieldOptionLabelText(option) : String(value);
}

/**
 * A quantity's unit state over its rows (local — a server's rows are the loaded ones): the
 * quantity-bearing rows' non-empty units are exactly one and none of those rows has an empty unit
 * → `single`; two or more distinct → `mixed` (even with empty ones); anything else → `unknown`.
 * Undefined = the field is no unit-paired quantity (a fixed unit or none — as before).
 */
export function unitStateOf(
  field: FieldMeaningSource | undefined,
  fields: readonly FieldMeaningSource[],
  rows: readonly Readonly<Record<string, unknown>>[],
): UnitState | undefined {
  const unitField = unitFieldOf(field, fields);
  const derived = field && fieldUnitSource(field, fields).kind === "derived";
  if (!field || (!unitField && !derived)) return undefined;
  if (
    derived &&
    !rows.some((row) => derivedCellUnit(row, field.key) !== undefined)
  )
    return undefined;
  const units = new Set<unknown>();
  let empty = false;
  let counted = 0;
  for (const row of rows) {
    if (isBlank(row[field.key])) continue;
    counted += 1;
    const unit = unitField
      ? row[unitField.key]
      : derivedCellUnit(row, field.key);
    if (isBlank(unit)) empty = true;
    else units.add(unit);
  }
  if (!counted) return UNKNOWN_UNIT;
  if (units.size >= 2) return { state: "mixed" };
  if (units.size === 1 && !empty)
    return {
      state: "single",
      unit: unitField
        ? unitLabelOf(unitField, [...units][0])
        : String([...units][0]),
    };
  return UNKNOWN_UNIT;
}

// ── unit source · unit equality (ADR-347 Decision 5 · 사용자 결정 3) ─────────

/**
 * The symbols of the Intl unit ids (ECMA-402 sanctioned units) — kept here, never read from the run
 * environment's `Intl.NumberFormat`: CLDR versions give other symbols (`hour` → `hr`), and the
 * Builder's check, the Preview's row verdict and the exported code must say the same (사용자 결정 3 —
 * `hour` = `h`). A compound `<a>-per-<b>` is `<a>/<b>`; an id not here equals only itself.
 */
export const INTL_UNIT_SYMBOLS: Readonly<Record<string, string>> = {
  acre: "ac",
  bit: "bit",
  byte: "B",
  celsius: "°C",
  centimeter: "cm",
  day: "d",
  degree: "°",
  fahrenheit: "°F",
  "fluid-ounce": "fl oz",
  foot: "ft",
  gallon: "gal",
  gigabit: "Gb",
  gigabyte: "GB",
  gram: "g",
  hectare: "ha",
  hour: "h",
  inch: "in",
  kelvin: "K",
  kilobit: "kb",
  kilobyte: "kB",
  kilogram: "kg",
  kilometer: "km",
  liter: "L",
  megabit: "Mb",
  megabyte: "MB",
  meter: "m",
  microsecond: "μs",
  mile: "mi",
  "mile-scandinavian": "mil",
  milliliter: "mL",
  millimeter: "mm",
  millisecond: "ms",
  minute: "min",
  month: "mo",
  nanosecond: "ns",
  ounce: "oz",
  percent: "%",
  petabyte: "PB",
  pound: "lb",
  second: "s",
  stone: "st",
  terabit: "Tb",
  terabyte: "TB",
  week: "wk",
  yard: "yd",
  year: "yr",
};

/** An Intl unit id's symbol by the fixed table (a compound by its parts; an unknown id as it is). */
export function intlUnitSymbol(id: string): string {
  const parts = id.split("-per-");
  if (parts.length === 2 && parts.every((part) => part in INTL_UNIT_SYMBOLS))
    return `${INTL_UNIT_SYMBOLS[parts[0]!]}/${INTL_UNIT_SYMBOLS[parts[1]!]}`;
  return INTL_UNIT_SYMBOLS[id] ?? id;
}

/**
 * ADR-347 Decision 5 — where a field's unit comes from: `fixed` (one text — `unit.text`, or the
 * `numberFormat` Intl unit by the fixed table), `paired` (the same row's unit field), `none` (no
 * declaration). The written declaration comes first, a derived field's too (a computed · rollup ·
 * limit-part field may declare its unit). A locally calculated rollup carries its proven result unit.
 */
export type FieldUnitSource =
  | { readonly kind: "fixed"; readonly unit: string }
  | { readonly kind: "paired"; readonly field: FieldMeaningSource }
  | { readonly kind: "derived"; readonly key: string }
  | { readonly kind: "none" };

const NO_UNIT: FieldUnitSource = { kind: "none" };

export function fieldUnitSource(
  field: FieldMeaningSource | undefined,
  fields: readonly FieldMeaningSource[],
): FieldUnitSource {
  if (!field || field.type !== "number") return NO_UNIT;
  const unit = field.unit;
  if (unit && "text" in unit) {
    const text = unit.text.trim();
    return text ? { kind: "fixed", unit: text } : NO_UNIT;
  }
  if (unit && "fieldId" in unit) {
    const paired = unitFieldOf(field, fields);
    return paired ? { kind: "paired", field: paired } : NO_UNIT;
  }
  const format = field.numberFormat;
  if (format?.style === "unit" && format.unit)
    return { kind: "fixed", unit: intlUnitSymbol(format.unit) };
  if (
    field.rollup &&
    field.rollup.fn !== "count" &&
    field.rollup.fn !== "uniqueCount"
  )
    return { kind: "derived", key: field.key };
  return NO_UNIT;
}

/**
 * 사용자 결정 3 — two units are one when their texts are the same after trimming (case kept: `mg` ≠
 * `Mg`). No conversion (HC2): `kg` and `g` are two units.
 */
export const sameUnit = (a: string, b: string): boolean =>
  a.trim() === b.trim();

/**
 * The unit a row's value is in by its source: the fixed text, the row's unit cell (`null` = empty),
 * or `undefined` when the field declares none (사용자 결정 4 — no check then).
 */
export function rowUnitOf(
  source: FieldUnitSource,
  row: unknown,
): string | null | undefined {
  if (source.kind === "none") return undefined;
  if (source.kind === "fixed") return source.unit;
  if (source.kind === "derived") return derivedCellUnit(row, source.key);
  const value =
    row && typeof row === "object"
      ? (row as Record<string, unknown>)[source.field.key]
      : undefined;
  return isBlank(value) ? null : String(value).trim();
}

/**
 * A server group's unit state from its companion aggregates (`unitStates` — `unitCount` · `unitMin`
 * · `unitValues`, and the group's row count of the same range): `single` only when one unit is
 * proven for every row (`unitValues` = rows) — stricter than the local rule, so it hides a number
 * the local rule would show, never the reverse.
 */
export function unitStateFromServer(
  field: FieldMeaningSource | undefined,
  fields: readonly FieldMeaningSource[],
  answer:
    | {
        readonly unitCount?: unknown;
        readonly unitMin?: unknown;
        readonly unitValues?: unknown;
        readonly rows?: unknown;
      }
    | undefined,
): UnitState | undefined {
  const unitField = unitFieldOf(field, fields);
  if (!unitField) return undefined;
  const count = Number(answer?.unitCount);
  if (Number.isFinite(count) && count >= 2) return { state: "mixed" };
  const values = Number(answer?.unitValues);
  const rows = Number(answer?.rows);
  if (
    count === 1 &&
    !isBlank(answer?.unitMin) &&
    Number.isFinite(values) &&
    values === rows
  )
    return { state: "single", unit: unitLabelOf(unitField, answer!.unitMin) };
  return UNKNOWN_UNIT;
}

/**
 * A server's totals object read for the unit field's key (`responseMapping.totalsPath`): one
 * non-empty text (or an array of one) → `single`, two or more distinct → `mixed`, anything else
 * (absent · `null` · empty · an array with an empty element) → `unknown`.
 */
export function unitStateFromTotals(
  field: FieldMeaningSource | undefined,
  fields: readonly FieldMeaningSource[],
  value: unknown,
): UnitState | undefined {
  const unitField = unitFieldOf(field, fields);
  if (!unitField) return undefined;
  const list = Array.isArray(value) ? value : [value];
  if (!list.length || list.some(isBlank)) return UNKNOWN_UNIT;
  const distinct = new Set(list);
  if (distinct.size >= 2) return { state: "mixed" };
  return { state: "single", unit: unitLabelOf(unitField, list[0]) };
}

/**
 * ADR-342 §4.3 — an aggregate a paired unit decides (the number-folding six · a least · a most): over a
 * quantity of a unit field its request carries the unit's companion aggregates (`unitStates`).
 */
export function aggregateReadsUnit(
  field: FieldMeaningSource | undefined,
  fields: readonly FieldMeaningSource[] | undefined,
  fn: string,
): boolean {
  return (
    !!field &&
    !!fields &&
    FOLDING_AGGREGATES.has(fn) &&
    !!unitFieldOf(field, fields)
  );
}

/**
 * ADR-355 Decision 12 — where a field stands when a Chart takes its columns by itself: the least
 * number first, `avoid` never. From what the table declares, not from names — only a table that
 * declares no key has the column called `id`, else `key`, for one (as a hierarchy's key is found).
 */
export function fieldAutoRank(
  field: FieldMeaningSource & Pick<CatalogDataField, "format">,
  table: {
    readonly keyField?: string;
    readonly titleField?: string;
    readonly schema: readonly { readonly key: string }[];
  },
): "avoid" | number {
  const isKey = table.keyField
    ? field.id === table.keyField
    : field.key ===
      ["id", "key"].find((key) => table.schema.some((own) => own.key === key));
  if (
    isKey ||
    field.role ||
    field.visibility === "hidden" ||
    (field.format && AVOIDED_FORMATS.has(field.format))
  )
    return "avoid";
  if (field.type === "number") return field.aggregate === "none" ? 1 : 0;
  if (fieldOptionsOf(field)) return 0;
  if (field.id !== undefined && field.id === table.titleField) return 1;
  if (field.type === "date") return 3;
  if (field.type === "reference") return 4;
  return field.type === "array" || field.type === "object" ? 5 : 2;
}
const AVOIDED_FORMATS: ReadonlySet<string> = new Set(["email", "url", "image"]);

export type FieldAggregateRefusal =
  | "forbidden"
  | "mixedUnits"
  | "unknownUnits"
  /** ADR-343 Decision 7 — a sum · mean · median of values read through a reference. */
  | "crossed"
  /** ADR-351 Decision 8 — a hierarchy's sum · mean · median of a value its rows' own children gave. */
  | "ownChildren";

/**
 * Decision 6 · 사용자 결정 7 — whether a field refuses an aggregate (the field's constraint wins
 * over an element's setting): `forbidden` (a field that blocks aggregates, a code-like text) for the
 * number-folding six; `mixedUnits` · `unknownUnits` for them over a paired quantity.
 * A choice field's least · most are by the choices' order and stay allowed.
 */
export function fieldAggregateRefusal(
  field: FieldMeaningSource | undefined,
  fn: string,
  unitState?: UnitState,
  /** The aggregate runs over a hierarchy's rows; `fields` = the rows' own schema. */
  tree?: { readonly fields: readonly FieldMeaningSource[] },
): FieldAggregateRefusal | undefined {
  if (!field || !FOLDING_AGGREGATES.has(fn)) return undefined;
  // (ADR-342 Decision 1 · ADR-351 Decision 8 — a row's own children folded into it already count
  //  in its value: adding the rows of the tree up again counts them once per level.)
  if (
    tree &&
    (fn === "sum" || fn === "mean" || fn === "median") &&
    foldsOwnChildren(field, tree.fields)
  )
    return "ownChildren";
  // (ADR-343 Decision 7 — a value read through a reference repeats once for each row pointing at its
  //  target: a sum · mean · median of them is not the target's. Blank, never a wrong number.)
  if (
    field.path &&
    field.path.length > 1 &&
    (fn === "sum" || fn === "mean" || fn === "median")
  )
    return "crossed";
  const ordered = (fn === "min" || fn === "max") && !!fieldOptionsOf(field);
  if (!ordered && (field.aggregate === "none" || field.role === "identifier"))
    return "forbidden";
  if (unitState?.state === "mixed") return "mixedUnits";
  if (unitState?.state === "unknown") return "unknownUnits";
  return undefined;
}

/** The words a refused aggregate shows in place of a number (no site language — translation is another topic). */
export const FIELD_AGGREGATE_REFUSAL_TEXT: Readonly<
  Record<FieldAggregateRefusal, string>
> = {
  forbidden: "Blocked by field",
  mixedUnits: "Mixed units",
  unknownUnits: "Unit unknown",
  // (Decision 7 — the cell stays blank; the panels say why.)
  crossed: "",
  ownChildren: "Already totals its children",
};

/** Whether a column is a rollup of the rows under each row of its own table's hierarchy. */
export function foldsOwnChildren(
  field: FieldMeaningSource | undefined,
  fields: readonly FieldMeaningSource[],
): boolean {
  const from = field?.rollup?.from;
  if (!from) return false;
  const raw = (id: string) => id.replace(/^data:(?:collection|field):/, "");
  const parent = fields.find((item) => item.id === raw(from.field));
  const reference = fieldReferenceOf(parent);
  return (
    !!reference?.hierarchy && reference.collectionId === raw(from.collectionId)
  );
}

/**
 * Decision 6 — an aggregate's value as a cell shows it: the refusal's words, or the number with the
 * field's format and the unit (`single`'s, else a fixed one), a choice field's least · most as the
 * choice's label. Undefined = the field declares no meaning for it (the value as it is — HC6).
 */
export function fieldAggregateDisplay(
  field: FieldMeaningSource | undefined,
  fn: string,
  value: unknown,
  unitState?: UnitState,
): string | undefined {
  if (!field) return undefined;
  // (A refused aggregate shows only the reason — the value is not a number, HC4: never a stored value.)
  const refused = fieldAggregateRefusal(field, fn, unitState);
  if (refused) return FIELD_AGGREGATE_REFUSAL_TEXT[refused];
  if ((fn === "min" || fn === "max") && fieldOptionsOf(field))
    return fieldDisplayOf(field, value)?.text;
  if (field.type !== "number" || field.role === "identifier") return undefined;
  if (fn === "count" || fn === "uniqueCount" || fn === "applied")
    return undefined;
  if (fn === "extent" || fn === "unique") return undefined;
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  if (!field.numberFormat && !field.unit) return undefined;
  const number = numberFormatOf(field.numberFormat).format(value);
  const unit =
    unitState?.state === "single"
      ? unitState.unit
      : field.unit && "text" in field.unit
        ? field.unit.text
        : "";
  return unit ? `${number} ${unit}` : number;
}

/**
 * Decision 6 — the aggregate of choices' least · most by the choices' order (a value outside the
 * choices is left out — `fieldOptionsCompared`); undefined = not a choice field or not those fns.
 */
export function fieldOrderedAggregate(
  field: FieldMeaningSource | undefined,
  fn: string,
  cells: readonly unknown[],
): { readonly value: unknown; readonly outside: number } | undefined {
  if ((fn !== "min" && fn !== "max") || !fieldOptionsOf(field))
    return undefined;
  const { kept, outside } = fieldOptionsCompared(field, cells);
  if (!kept.length) return { value: null, outside };
  let best = kept[0];
  for (const cell of kept)
    if (
      fn === "min"
        ? compareOptionOrder(field, cell, best) < 0
        : compareOptionOrder(field, cell, best) > 0
    )
      best = cell;
  return { value: best, outside };
}

/**
 * Decision 6 · 사용자 결정 12 — a field's default aggregate as Chart's category-folding set takes it:
 * `sum` · `mean` · `median` · `min` · `max` as they are, the rest unsupported (a count of folded
 * categories is not a count of rows), a blocked field forbidden; undefined = no declaration (Chart's
 * `sum`, HC6).
 */
export function fieldChartAggregateOf(
  field: FieldMeaningSource | undefined,
):
  | { readonly aggregate: "sum" | "mean" | "median" | "min" | "max" }
  | { readonly unsupported: true }
  | { readonly forbidden: true }
  | undefined {
  if (!field) return undefined;
  if (field.role === "identifier") return { forbidden: true };
  const declared = field.aggregate;
  if (!declared) return undefined;
  if (declared === "none") return { forbidden: true };
  return declared === "sum" ||
    declared === "mean" ||
    declared === "median" ||
    declared === "min" ||
    declared === "max"
    ? { aggregate: declared }
    : { unsupported: true };
}

/** The keys a field's meaning is stored under (`fieldMeaningOf`'s result). */
export type FieldMeaningDeclared = Partial<
  Pick<
    CatalogDataField,
    | "options"
    | "numberFormat"
    | "unit"
    | "aggregate"
    | "role"
    | "visibility"
    | "filterable"
    | "titleField"
  >
>;

/**
 * What a field declares of its meaning, as plain JSON — only the keys it declares (a field with none
 * gives `{}`, HC6). The AI tools read it so the model sees the same definition the surfaces read
 * (ADR-341 Decision 10 — choices stay at their 100-item cap).
 */
export function fieldMeaningOf(
  field: FieldMeaningSource | undefined,
): FieldMeaningDeclared {
  if (!field) return {};
  return {
    ...(field.options?.length ? { options: field.options } : {}),
    ...(field.numberFormat ? { numberFormat: field.numberFormat } : {}),
    ...(field.unit ? { unit: field.unit } : {}),
    ...(field.aggregate ? { aggregate: field.aggregate } : {}),
    ...(field.role ? { role: field.role } : {}),
    ...(field.visibility ? { visibility: field.visibility } : {}),
    ...(field.filterable !== undefined ? { filterable: field.filterable } : {}),
    ...(field.titleField ? { titleField: field.titleField } : {}),
  };
}

// ── title · role · visibility ─────────────────────────────────────────────

/** The title names a guess reads, in order (사용자 결정 2 — ADR-339 Decision 2's order). */
const TITLE_FIELD_NAMES = ["title", "name", "label"] as const;

/**
 * Decision 3 · 사용자 결정 2 — the field that names a collection's row: the declared `titleField`,
 * else a field keyed `title` → `name` → `label`, else the first text field that is no key field
 * (`exclude` — the collection's own key field, or the key a reference matches), has no format, no
 * choices and is not code-like. Undefined = none (the row's key names it). Every place that knows
 * the table reads this — page titles · breadcrumbs, reference cells · pickers, ADR-343's lists.
 */
export function collectionTitleFieldOf<
  F extends FieldMeaningSource & { format?: string },
>(
  collection: {
    readonly schema?: readonly F[];
    readonly titleField?: string;
    readonly keyField?: string;
  },
  exclude?: string,
): F | undefined {
  const schema = collection.schema ?? [];
  if (collection.titleField) {
    const declared = schema.find((field) => field.id === collection.titleField);
    if (declared) return declared;
  }
  for (const name of TITLE_FIELD_NAMES) {
    const named = resolveField(schema, name);
    if (named?.id) return named;
  }
  const keyId = exclude ?? collection.keyField;
  return schema.find(
    (field) =>
      field.id &&
      field.id !== keyId &&
      (field.type ?? "string") === "string" &&
      !field.format &&
      !field.options?.length &&
      field.role !== "identifier",
  );
}

/** Decision 3 — an object · array field's declared title child (never guessed), or `undefined`. */
export function objectTitleFieldOf(
  field: FieldMeaningSource | undefined,
): CatalogDataField | undefined {
  if (!field?.titleField || (field.type !== "object" && field.type !== "array"))
    return undefined;
  return field.children?.find((child) => child.id === field.titleField);
}

/** Decision 8 — a cell's alignment: a number at the end, a code-like · text · choice at the start. */
export function fieldAlignOf(
  field: FieldMeaningSource | undefined,
): "start" | "end" {
  return field?.type === "number" && !field.options?.length ? "end" : "start";
}

/**
 * Decision 8 — the input an editable cell gets: a choice field picks, a number field a number field,
 * the rest text; none for a server-written (audit) column or a computed one.
 */
export function fieldEditorOf(
  field: FieldMeaningSource | undefined,
): "select" | "number" | "text" | undefined {
  if (!field) return "text";
  if (field.role === "audit" || field.formula !== undefined) return undefined;
  if (field.options?.length) return "select";
  if (field.type === "number") return "number";
  return "text";
}

/**
 * Decision 7 — where a field shows by default and whether it is a filter candidate (absent =
 * `list` · `detail` are, `hidden` · an audit column are not). Hiding is not security — the response
 * still has the value.
 */
export function fieldVisibilityOf(field: FieldMeaningSource | undefined): {
  readonly visibility: FieldVisibility;
  readonly filterable: boolean;
} {
  const visibility =
    field?.visibility ?? (field?.role === "audit" ? "detail" : "list");
  const filterable =
    field?.filterable ?? (visibility !== "hidden" && field?.role !== "audit");
  return { visibility, filterable };
}

// ── shown value (Phase 3 — 사용자 결정 3 · 8) ──────────────────────────────

/** The one locale the shown numbers use — Canvas and the DOM read the same text (HC3). */
const FIELD_DISPLAY_LOCALE = "en-US";
const numberFormats = new Map<string, Intl.NumberFormat>();
// (By the declaration object first — a cell need not serialize it again.)
const numberFormatsByObject = new WeakMap<object, Intl.NumberFormat>();
function numberFormatOf(
  format: NumberFormatValue | undefined,
): Intl.NumberFormat {
  if (format) {
    const held = numberFormatsByObject.get(format);
    if (held) return held;
  }
  const made = numberFormatByText(format);
  if (format) numberFormatsByObject.set(format, made);
  return made;
}
function numberFormatByText(
  format: NumberFormatValue | undefined,
): Intl.NumberFormat {
  const key = JSON.stringify(format ?? {});
  let made = numberFormats.get(key);
  if (!made) {
    try {
      made = new Intl.NumberFormat(
        FIELD_DISPLAY_LOCALE,
        format as Intl.NumberFormatOptions,
      );
    } catch {
      made = new Intl.NumberFormat(FIELD_DISPLAY_LOCALE);
    }
    numberFormats.set(key, made);
  }
  return made;
}

export type FieldDisplayKind =
  | "text"
  | "number"
  | "choice"
  | "choices"
  | "identifier"
  | "reference"
  | "list";
export interface FieldDisplay {
  readonly kind: FieldDisplayKind;
  readonly text: string;
  readonly tone?: FieldOptionTone;
  readonly color?: FieldOptionColor;
  /** 사용자 결정 8 — a value outside the choices (shown as it is, neutral, counted). */
  readonly missing?: boolean;
}
export interface FieldDisplayEnv {
  /** The same row (a unit field's value). */
  readonly row?: Readonly<Record<string, unknown>>;
  /** The row's fields (a unit field's definition — its choices name the unit). */
  readonly fields?: readonly FieldMeaningSource[];
  /** A reference field's target row title (its title cell on the row — `collectionTitleFieldOf`). */
  readonly referenceTitle?: unknown;
}

const isBlank = (value: unknown) =>
  value === null || value === undefined || value === "";

/**
 * Decision 2 · 사용자 결정 3 — a stored value as a display place shows it: a choice's label, a number
 * with the field's format and unit, a reference's target title, a code-like text as it is.
 * Undefined = the field declares no meaning for it (the value as it is — HC6).
 */
export function fieldDisplayOf(
  field: FieldMeaningSource | undefined,
  value: unknown,
  env: FieldDisplayEnv = {},
): FieldDisplay | undefined {
  if (!field) return undefined;
  if (fieldOptionsOf(field)) {
    if (Array.isArray(value)) {
      const shown = value.map((item) => {
        const option = fieldOptionOf(field, item);
        return option ? fieldOptionLabelText(option) : String(item);
      });
      return {
        kind: "choices",
        text: shown.join(", "),
        ...(value.some((item) => !isBlank(item) && !fieldOptionOf(field, item))
          ? { missing: true }
          : {}),
      };
    }
    if (isBlank(value)) return { kind: "choice", text: "" };
    const option = fieldOptionOf(field, value);
    if (!option)
      return {
        kind: "choice",
        text: String(value),
        tone: "neutral",
        missing: true,
      };
    return {
      kind: "choice",
      text: fieldOptionLabelText(option),
      ...(option.tone ? { tone: option.tone } : {}),
      ...(option.color ? { color: option.color } : {}),
    };
  }
  if (field.role === "identifier")
    return { kind: "identifier", text: isBlank(value) ? "" : String(value) };
  if (field.type === "reference" && env.referenceTitle !== undefined)
    return {
      kind: "reference",
      text: isBlank(env.referenceTitle)
        ? isBlank(value)
          ? ""
          : String(value)
        : String(env.referenceTitle),
    };
  if (
    field.type === "number" &&
    (field.numberFormat || field.unit || derivedCellUnit(env.row, field.key))
  ) {
    if (typeof value !== "number" || !Number.isFinite(value))
      return { kind: "number", text: isBlank(value) ? "" : String(value) };
    const number = numberFormatOf(field.numberFormat).format(value);
    const unit = unitTextOf(field, env);
    return { kind: "number", text: unit ? `${number} ${unit}` : number };
  }
  return undefined;
}

/** A number field's unit as text: the fixed text, or the same row's unit field (its choice label). */
function unitTextOf(field: FieldMeaningSource, env: FieldDisplayEnv): string {
  const unit = field.unit;
  if (!unit) return derivedCellUnit(env.row, field.key) ?? "";
  if ("text" in unit) return unit.text;
  const unitField = env.fields?.find((item) => item.id === unit.fieldId);
  if (!unitField) return "";
  const raw = env.row?.[unitField.key];
  return isBlank(raw) ? "" : unitLabelOf(unitField, raw);
}

/**
 * Decision 5 — the grade · color a row value gives a Badge · StatusLight: its choice's, else (a
 * text field without choices) the value when it is a variant name the target takes. Undefined =
 * neither (the node's own variant).
 */
export function fieldToneOf(
  field: FieldMeaningSource | undefined,
  value: unknown,
):
  | { readonly tone?: FieldOptionTone; readonly color?: FieldOptionColor }
  | undefined {
  if (fieldOptionsOf(field)) {
    const option = fieldOptionOf(field, value);
    if (!option) return isBlank(value) ? undefined : { tone: "neutral" };
    if (!option.tone && !option.color) return undefined;
    return {
      ...(option.tone ? { tone: option.tone } : {}),
      ...(option.color ? { color: option.color } : {}),
    };
  }
  if (typeof value !== "string") return undefined;
  if ((FIELD_OPTION_TONES as readonly string[]).includes(value))
    return { tone: value as FieldOptionTone };
  // (A named color — StatusLight's five it does not take read as their grade, §4.2.)
  if ((FIELD_OPTION_COLORS as readonly string[]).includes(value))
    return { color: value as FieldOptionColor };
  return undefined;
}

/**
 * Whether a display place shows this field differently from its stored value (choices, a code-like
 * text, a formatted · unit number, a reference) — the rest are read as they are (HC6).
 */
export function fieldHasDisplay(field: FieldMeaningSource): boolean {
  return (
    !!fieldOptionsOf(field) ||
    field.role === "identifier" ||
    (field.type === "number" &&
      (!!field.numberFormat || !!field.unit || !!field.rollup)) ||
    field.type === "reference" ||
    // (An object · list field's declared title — a Table cell names each object by it.)
    !!objectTitleFieldOf(field)
  );
}

/**
 * Decision 6 · 사용자 결정 12 — what a Chart reads of a measure field's folding: refuse (a blocked field
 * · a code-like text), the unit field (a paired quantity — the cells it folds), the field default the
 * budget takes (`aggregate`), or one it cannot (`budget` — refused only when the Chart names none and
 * the budget really folds categories). Undefined = the field declares nothing (Chart's `sum`, HC6).
 */
export function chartFieldRuleOf(
  field: FieldMeaningSource | undefined,
  fields: readonly FieldMeaningSource[],
):
  | {
      readonly key: string;
      readonly blocked?: true;
      readonly unitKey?: string;
      readonly budget?: true;
      readonly aggregate?: "sum" | "mean" | "median" | "min" | "max";
    }
  | undefined {
  if (!field) return undefined;
  const chart = fieldChartAggregateOf(field);
  const unitKey = unitFieldOf(field, fields)?.key;
  const blocked = chart && "forbidden" in chart;
  const budget = chart && "unsupported" in chart;
  const aggregate = chart && "aggregate" in chart ? chart.aggregate : undefined;
  // (ADR-343 Decision 7 — a measure read through a reference repeats once for each row pointing at its
  //  target: Chart's default `sum` of it is not the target's. Like a default the budget cannot take: refused
  //  when the Chart names no aggregate and really folds; a declared least · most of it is fine.)
  const crossed =
    !!field.path &&
    field.path.length > 1 &&
    aggregate !== "min" &&
    aggregate !== "max";
  if (!blocked && !budget && !crossed && !aggregate && !unitKey)
    return undefined;
  return {
    key: field.key,
    ...(blocked ? { blocked: true as const } : {}),
    ...(unitKey ? { unitKey } : {}),
    ...(budget || crossed ? { budget: true as const } : {}),
    ...(aggregate ? { aggregate } : {}),
  };
}

/**
 * ADR-341 Phase 4 — what a Chart's data fields say, as the Chart's props: `dataFieldRules` (a rule
 * per measure — blocked · unit-paired · budget — then, last, the shown choices · format) and the
 * `budgetAggregate` the first measure's default gives when the Chart names none.
 */
export function chartFieldMeaningProps(
  props: Readonly<Record<string, unknown>>,
  fields: readonly FieldMeaningSource[],
): { dataFieldRules?: string[]; budgetAggregate?: string } {
  const measures =
    props.dataMode === "columns"
      ? (Array.isArray(props.valueFields)
          ? (props.valueFields as readonly unknown[])
          : []
        ).filter((key): key is string => typeof key === "string")
      : typeof props.metric === "string"
        ? [props.metric]
        : [];
  // (A layer's value field is a measure too — its category's rows are summed.)
  if (Array.isArray(props.layers))
    for (const layer of props.layers as readonly unknown[]) {
      const value = (layer as { value?: unknown } | null)?.value;
      if (typeof value === "string") measures.push(value);
    }
  const rules = measures.flatMap((measure) => {
    const rule = chartFieldRuleOf(
      resolveField(fields, measure) ?? undefined,
      fields,
    );
    return rule ? [rule] : [];
  });
  const encoded = rules.map(({ aggregate: _, ...rule }) =>
    JSON.stringify(rule),
  );
  // Keep raw rows and their keys intact for selection and !item. Both scene consumers
  // apply these defaults only to the grid's presentation.
  const choices = (ref: unknown) =>
    typeof ref === "string"
      ? fieldOptionsOf(resolveField(fields, ref) ?? undefined)?.options.map(
          ({ value, label }) => [
            String(value),
            fieldOptionLabelText({ value, label }),
          ],
        )
      : undefined;
  const dimensionChoices = choices(props.dimension);
  const seriesChoices =
    props.dataMode === "columns" ? undefined : choices(props.color);
  const formatOptions = measures[0]
    ? fieldNumberFormatOf(resolveField(fields, measures[0]) ?? undefined)
        .numberFormat
    : undefined;
  if (dimensionChoices || seriesChoices || formatOptions)
    encoded.push(
      JSON.stringify({ dimensionChoices, seriesChoices, formatOptions }),
    );
  const declared = rules.find((rule) => rule.aggregate)?.aggregate;
  return {
    ...(encoded.length ? { dataFieldRules: encoded } : {}),
    ...(declared ? { budgetAggregate: declared } : {}),
  };
}

/**
 * Whether a schema declares anything an aggregate reads (a default aggregate, a format, a unit, a
 * code-like role, choices) — a schema with none keeps the evaluator's values as they are (HC6).
 */
export function fieldsDeclareAggregateMeaning(
  schema: readonly FieldMeaningSource[] | undefined,
): boolean {
  return !!schema?.some(
    (field) => field.aggregate !== undefined || fieldHasDisplay(field),
  );
}

/** A row value's choice (or named) grade · color as the target's `variant` — undefined = the node's own. */
export function fieldVariantFor(
  target: FieldVariantTarget,
  field: FieldMeaningSource | undefined,
  value: unknown,
): string | undefined {
  const tone = fieldToneOf(field, value);
  return tone ? fieldVariantOf(target, tone.tone, tone.color) : undefined;
}

/**
 * Decision 5 — a schedule's (Gantt · EventCalendar) `color` role value: a choice field's value as
 * its choice's Badge variant (color, else grade), any other value as it is. Timeline's `color` role
 * is a status (`completed` · `current` · `upcoming`) and does not read this.
 */
export function scheduleColorOf(
  field: FieldMeaningSource | undefined,
  value: unknown,
): unknown {
  if (!fieldOptionsOf(field)) return value;
  return fieldVariantFor("Badge", field, value) ?? value;
}
