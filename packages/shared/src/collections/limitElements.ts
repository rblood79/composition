/**
 * ADR-343 Decision 8 (breakdown Phase 5 「요소의 정의 읽기」) — a Meter · ProgressBar whose `value` is
 * one field token reads the field's limit from the bound row: the floor (`minValue`), the ceiling
 * (`maxValue`) and, for a Meter, the grade as its `variant`. What the node writes itself is the
 * override (`authored`): the definition fills only what the node leaves unset. One function — the
 * resolver (Canvas · Preview · Publish) and the panel (「정의에서 온 값」) both read it.
 *
 * Nothing is derived when there is nothing to say (the value or the ceiling empty — a row not
 * measured · a part with no limit); a limit that cannot be read (`unknown`) leaves the variant
 * alone and gives no bounds (never NaN) — the grade is not 「normal」.
 */
import type { CatalogLimitLevel } from "../catalog/document/types";
import {
  rowLimitFields,
  rowLimitReading,
  type LimitReading,
} from "./limitCells";
import type { ViewRunField } from "./view/evaluate";

export const LIMIT_ELEMENT_TYPES = ["Meter", "ProgressBar"] as const;
export type LimitElementType = (typeof LIMIT_ELEMENT_TYPES)[number];
export const isLimitElementType = (type: string): type is LimitElementType =>
  (LIMIT_ELEMENT_TYPES as readonly string[]).includes(type);

/** The keys the definition can fill (a ProgressBar has no `variant`). */
export type LimitDerivedKey = "value" | "minValue" | "maxValue" | "variant";
export type LimitDerivedProps = Partial<
  Record<LimitDerivedKey, number | string>
>;

/** A Meter's S2 `variant` for each grade (`unknown` has none: the node's own). */
export const LIMIT_METER_VARIANTS: Readonly<
  Record<Exclude<CatalogLimitLevel, "unknown">, string>
> = {
  normal: "positive",
  warn: "notice",
  action: "negative",
  over: "negative",
};

/** The field a `value` prop names when it is one token (`{hours}` · `{#f-hours}`): by key or by id. */
export function limitTokenOf(
  value: unknown,
): { id?: string; key?: string } | undefined {
  const token =
    typeof value === "string"
      ? /^\{([^{}|]+)\}$/.exec(value)?.[1]?.trim()
      : undefined;
  if (token === undefined) return undefined;
  return token.startsWith("#") ? { id: token.slice(1) } : { key: token };
}

/** The value field with a limit that the node's `value` token names, among the row's fields. */
export function limitFieldOf(
  fields: readonly ViewRunField[] | undefined,
  value: unknown,
): ViewRunField | undefined {
  const named = limitTokenOf(value);
  if (!named || !fields) return undefined;
  const found = fields.find((field) =>
    named.id !== undefined ? field.id === named.id : field.key === named.key,
  );
  return found?.limit ? found : undefined;
}

/**
 * What a reading gives an element (a pure step — the panel and the tests read it too). `grade` = the
 * row's grade cell when it has one (the server's on an API row, else the one worked out here): the
 * colour follows what the row shows (ADR-343 Decision 8 「서버 값이 먼저다」); the bounds stay the
 * reading's.
 */
export function limitPropsOf(
  type: LimitElementType,
  reading: LimitReading,
  value: unknown,
  grade?: unknown,
): LimitDerivedProps | undefined {
  const { outcome } = reading;
  const level = grade === undefined ? outcome.level : grade;
  if (outcome.level === null && (level === null || level === undefined))
    return undefined;
  const out: LimitDerivedProps = {};
  const number = typeof value === "number" ? value : Number(value);
  if (value !== "" && value !== null && Number.isFinite(number))
    out.value = number;
  if (reading.min !== undefined && reading.max !== undefined) {
    out.minValue = reading.min;
    out.maxValue = reading.max;
  }
  const variant =
    typeof level === "string" && level !== "unknown"
      ? LIMIT_METER_VARIANTS[level as keyof typeof LIMIT_METER_VARIANTS]
      : undefined;
  if (type === "Meter" && variant) out.variant = variant;
  return Object.keys(out).length ? out : undefined;
}

/**
 * What the row's limit gives the element `type` with `props` (its `value` token read from `values`,
 * a bound row's values), or `undefined` = nothing. `authored` = the keys the node writes itself:
 * they are left out.
 */
export function limitDerivedProps(
  type: string,
  props: Readonly<Record<string, unknown>>,
  values: object,
  authored: (key: LimitDerivedKey) => boolean = () => false,
): LimitDerivedProps | undefined {
  if (!isLimitElementType(type)) return undefined;
  const field = limitFieldOf(rowLimitFields(values), props.value);
  if (!field) return undefined;
  const read = rowLimitReading(values, { id: field.id });
  if (!read) return undefined;
  // (The row's grade cell for this value field, when the row carries one: the colour the row shows.)
  const gradeField = rowLimitFields(values)?.find(
    (item) =>
      item.limitPart?.part === "level" &&
      item.limitPart.of.replace(/^data:field:/, "") === field.id,
  );
  const derived = limitPropsOf(
    type,
    read.reading,
    (values as Record<string, unknown>)[field.key],
    gradeField
      ? (values as Record<string, unknown>)[gradeField.key]
      : undefined,
  );
  if (!derived) return undefined;
  const kept = Object.fromEntries(
    Object.entries(derived).filter(
      ([key]) => key === "value" || !authored(key as LimitDerivedKey),
    ),
  ) as LimitDerivedProps;
  return Object.keys(kept).length ? kept : undefined;
}
