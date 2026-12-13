import { catalogNumberFormatFits } from "./numberFormatValue";
import type {
  CatalogDataField,
  FieldAggregate,
  FieldOptionColor,
  FieldOptionTone,
  FieldRole,
  FieldVisibility,
} from "./types";

/**
 * ADR-341 — the closed sets of a data field's meaning (Decision 3 · 4 · 6 · 7) and the one check the
 * document validation runs on them (breakdown §4.1). The readers are `collections/fieldMeaning.ts`.
 */

/** 사용자 결정 4 — choices a field can hold (a list to pick from without search). */
export const FIELD_OPTION_LIMIT = 100;
export const FIELD_OPTION_TONES: readonly FieldOptionTone[] = [
  "neutral",
  "informative",
  "positive",
  "notice",
  "negative",
];
/** 사용자 결정 5 — S2 Badge's named colors (`Badge.d.ts` `variant`), in its order. */
export const FIELD_OPTION_COLORS: readonly FieldOptionColor[] = [
  "gray",
  "red",
  "orange",
  "yellow",
  "chartreuse",
  "celery",
  "green",
  "seafoam",
  "cyan",
  "blue",
  "indigo",
  "purple",
  "fuchsia",
  "magenta",
  "pink",
  "turquoise",
  "brown",
  "cinnamon",
  "silver",
];
/** The Column 「Group aggregate」 set (ADR-315 사용자 결정 4) + `"none"` (aggregates refused). */
export const FIELD_AGGREGATES: readonly FieldAggregate[] = [
  "none",
  "count",
  "sum",
  "mean",
  "median",
  "min",
  "max",
  "extent",
  "unique",
  "uniqueCount",
  "first",
  "last",
];
/** Aggregates that fold the numbers (Decision 6 — 「수를 접는 집계」, `min` · `max` aside). */
export const FIELD_NUMERIC_AGGREGATES: ReadonlySet<FieldAggregate> = new Set([
  "sum",
  "mean",
  "median",
  "extent",
]);
export const FIELD_ROLES: readonly FieldRole[] = ["identifier", "audit"];
export const FIELD_VISIBILITIES: readonly FieldVisibility[] = [
  "list",
  "detail",
  "hidden",
];
/** The keys a choice has (a closed shape — the document validation refuses others). */
export const FIELD_OPTION_KEYS = [
  "value",
  "label",
  "tone",
  "color",
  "inactive",
] as const;

/** Field types a row's name (`titleField`) cannot be — a nested or linked value has no one-line text. */
export function fieldTypeCannotName(type: unknown): boolean {
  return (
    type === "array" ||
    type === "object" ||
    type === "reference" ||
    type === "page"
  );
}

/** The text a choice is matched by — its label, or its value when it has none. */
export function fieldOptionLabelText(option: {
  value: unknown;
  label?: unknown;
}): string {
  return typeof option.label === "string" ? option.label : String(option.value);
}

export interface FieldMeaningProblem {
  code: string;
  /** The key under the field (`options` · `unit` …). */
  key: string;
}
const problem = (code: string, key: string): FieldMeaningProblem => ({
  code,
  key,
});
const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

/**
 * Breakdown §4.1 — a field's meaning properties against its type and its siblings. `siblings` =
 * the schema level it is in (a unit field is a sibling). Undefined = fits.
 */
export function fieldMeaningProblem(
  field: Readonly<Record<string, unknown>>,
  siblings: readonly Readonly<Record<string, unknown>>[],
): FieldMeaningProblem | undefined {
  const type = field.type;
  if (field.options !== undefined) {
    const found = optionsProblem(field.options, type);
    if (found) return found;
  }
  if (field.numberFormat !== undefined) {
    if (type !== "number" || !catalogNumberFormatFits(field.numberFormat))
      return problem("FIELD_NUMBER_FORMAT_INVALID", "numberFormat");
  }
  if (field.unit !== undefined) {
    const unit = field.unit;
    const style = isRecord(field.numberFormat)
      ? field.numberFormat.style
      : undefined;
    if (type !== "number" || !isRecord(unit) || style === "unit")
      return problem("FIELD_UNIT_INVALID", "unit");
    const keys = Object.keys(unit);
    if (keys.length !== 1) return problem("FIELD_UNIT_INVALID", "unit");
    if ("text" in unit) {
      if (typeof unit.text !== "string" || !unit.text.trim())
        return problem("FIELD_UNIT_INVALID", "unit");
    } else if ("fieldId" in unit) {
      const target = siblings.find((item) => item.id === unit.fieldId);
      if (
        typeof unit.fieldId !== "string" ||
        unit.fieldId === field.id ||
        !target ||
        target.type !== "string"
      )
        return problem("FIELD_UNIT_INVALID", "unit");
    } else return problem("FIELD_UNIT_INVALID", "unit");
  }
  if (field.aggregate !== undefined) {
    const aggregate = field.aggregate as FieldAggregate;
    if (
      !FIELD_AGGREGATES.includes(aggregate) ||
      (FIELD_NUMERIC_AGGREGATES.has(aggregate) && type !== "number")
    )
      return problem("FIELD_AGGREGATE_INVALID", "aggregate");
  }
  if (field.role !== undefined) {
    const role = field.role as FieldRole;
    if (
      !FIELD_ROLES.includes(role) ||
      (role === "identifier" &&
        (type !== "string" || field.options !== undefined)) ||
      (role === "audit" && field.required === true)
    )
      return problem("FIELD_ROLE_INVALID", "role");
  }
  if (
    field.visibility !== undefined &&
    !FIELD_VISIBILITIES.includes(field.visibility as FieldVisibility)
  )
    return problem("FIELD_VISIBILITY_INVALID", "visibility");
  if (field.filterable !== undefined && typeof field.filterable !== "boolean")
    return problem("FIELD_VISIBILITY_INVALID", "filterable");
  if (field.titleField !== undefined) {
    const children = Array.isArray(field.children)
      ? (field.children as readonly Readonly<Record<string, unknown>>[])
      : undefined;
    const target = children?.find((item) => item.id === field.titleField);
    if (
      (type !== "object" && type !== "array") ||
      typeof field.titleField !== "string" ||
      !target ||
      (target.type !== "string" && target.type !== "number")
    )
      return problem("FIELD_TITLE_FIELD_INVALID", "titleField");
  }
  return undefined;
}

function optionsProblem(
  options: unknown,
  type: unknown,
): FieldMeaningProblem | undefined {
  if (type !== "string" && type !== "number" && type !== "array")
    return problem("FIELD_OPTIONS_TYPE_MISMATCH", "options");
  if (!Array.isArray(options) || options.length === 0)
    return problem("FIELD_OPTIONS_INVALID", "options");
  if (options.length > FIELD_OPTION_LIMIT)
    return problem("FIELD_OPTIONS_LIMIT", "options");
  const values = new Set<string | number>();
  let valueType: string | undefined;
  for (const option of options) {
    if (!isRecord(option)) return problem("FIELD_OPTIONS_INVALID", "options");
    for (const key of Object.keys(option))
      if (!(FIELD_OPTION_KEYS as readonly string[]).includes(key))
        return problem("FIELD_OPTIONS_INVALID", "options");
    const value = option.value;
    const ofValue = typeof value;
    if (ofValue === "number" && !Number.isFinite(value as number))
      return problem("FIELD_OPTIONS_INVALID", "options");
    if (ofValue !== "string" && ofValue !== "number")
      return problem("FIELD_OPTIONS_INVALID", "options");
    if (type !== "array" && ofValue !== type)
      return problem("FIELD_OPTIONS_TYPE_MISMATCH", "options");
    // (An array field's choices are one JSON type — a stored list is compared by value.)
    if (valueType !== undefined && ofValue !== valueType)
      return problem("FIELD_OPTIONS_TYPE_MISMATCH", "options");
    valueType = ofValue;
    if (values.has(value as string | number))
      return problem("FIELD_OPTIONS_INVALID", "options");
    values.add(value as string | number);
    if (option.label !== undefined && typeof option.label !== "string")
      return problem("FIELD_OPTIONS_INVALID", "options");
    if (
      option.tone !== undefined &&
      !FIELD_OPTION_TONES.includes(option.tone as FieldOptionTone)
    )
      return problem("FIELD_OPTIONS_INVALID", "options");
    if (
      option.color !== undefined &&
      !FIELD_OPTION_COLORS.includes(option.color as FieldOptionColor)
    )
      return problem("FIELD_OPTIONS_INVALID", "options");
    if (option.inactive !== undefined && typeof option.inactive !== "boolean")
      return problem("FIELD_OPTIONS_INVALID", "options");
  }
  return fieldOptionsAmbiguity(
    options as readonly {
      value: string | number;
      label?: string;
      inactive?: boolean;
    }[],
  ) !== undefined
    ? problem("FIELD_OPTION_LABEL_AMBIGUOUS", "options")
    : undefined;
}

/**
 * 사용자 결정 13 — a choice list where a pasted text could name two choices: a choice's label is
 * another choice's value (compared as text — value `1` and label 「1」 too), or two active choices
 * share a label (an inactive one may share an active one's — read by label, the active one wins).
 * Returns the index of the first choice that makes it ambiguous, or `undefined`.
 */
export function fieldOptionsAmbiguity(
  options: readonly {
    value: string | number;
    label?: string;
    inactive?: boolean;
  }[],
): number | undefined {
  const valueAt = new Map<string, number>();
  options.forEach((option, index) => valueAt.set(String(option.value), index));
  const activeLabels = new Map<string, number>();
  for (const [index, option] of options.entries()) {
    const label = fieldOptionLabelText(option);
    const owner = valueAt.get(label);
    if (owner !== undefined && owner !== index) return index;
    if (option.inactive) continue;
    if (activeLabels.has(label)) return index;
    activeLabels.set(label, index);
  }
  return undefined;
}
