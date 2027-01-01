/**
 * The rules a field declares, asked of a schedule's write (the two forms and the drags — every one
 * goes through `commitScheduleWrite`): a required field left empty, a value outside a field's
 * choices, a reference whose rows may not share a period (`noOverlap`). One judgment for
 * EventCalendar and Gantt.
 *
 * Only what the write changes is judged — a row that already breaks a rule can still be given
 * another title. Only what is here refuses: rows that have not come are never guessed at (the
 * server has the last word — ADR-343 Decision 4).
 */
import type { CatalogDataField, CollectionPeriod } from "../document/types";
import { isDerivedField } from "../../collections/derivedField";
import {
  fieldOptionOfText,
  fieldOptionsOf,
} from "../../collections/fieldMeaning";
import { fieldReferenceOf } from "../../collections/fieldReference";
import { periodSpanOf } from "../../collections/period";
import type { CollectionDataSource } from "../../collections/resolveCollectionItems";
import { scheduleSpanOverlaps } from "../../collections/scheduleSpan";
import { collectionRowKeyOf } from "./cascaderLevels";
import { storeKeyOf } from "./collectionStoreKeys";

export interface ScheduleRefusal {
  readonly code:
    | "required"
    | "choice"
    | "inactive"
    | "overlap"
    /** A typed resource name no row has · several rows have. */
    | "unknown"
    | "ambiguous";
  /** The field's name for a person (absent = the component's own rule, no field's). */
  readonly field?: string;
}

type Row = Readonly<Record<string, unknown>>;
export const scheduleFieldName = (
  field: Pick<CatalogDataField, "key" | "label">,
): string => field.label || field.key;

const isEmpty = (value: unknown) =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && !value.trim());
const text = (value: unknown) => String(value ?? "");

export interface ScheduleRuleInput {
  readonly collection: CollectionDataSource;
  /** The rows as they are now (added · edited here too). */
  readonly rows: readonly unknown[];
  readonly fields: Row;
  /**
   * The row as it was: an update's, or the series row a new exception starts from (what it copies is
   * not a change).
   */
  readonly before?: Row;
  /** An update's row, by its store key. */
  readonly storeKey?: string;
  readonly timeZone: string;
  /** Fields a new row's form asks for and was given nothing (they are not in `fields`). */
  readonly asked?: readonly string[];
  /** A series: the field of an exception that names its row, and the field that name is read from. */
  readonly series?: { readonly field?: string; readonly itemKey?: string };
}

/** The fields to write (a choice's label as its value), or why they are not written. */
export function judgeScheduleWrite({
  collection,
  rows,
  fields,
  before,
  storeKey,
  timeZone,
  asked = [],
  series,
}: ScheduleRuleInput):
  | { readonly fields: Record<string, unknown> }
  | { readonly refused: ScheduleRefusal } {
  const schema = (collection.schema ?? []) as readonly CatalogDataField[];
  const dataKey = collectionRowKeyOf(collection);
  const keyOf = (row: Row) => text(storeKeyOf(row) ?? dataKey(row));
  const all = rows.filter(
    (row): row is Row => !!row && typeof row === "object",
  );
  const next = { ...fields };
  const changed = (key: string) =>
    (key in fields || asked.includes(key)) &&
    (!before || text(before[key]) !== text(next[key]));

  for (const field of schema) {
    if (!changed(field.key) || isDerivedField(field)) continue;
    const value = next[field.key];
    const name = scheduleFieldName(field);
    if (isEmpty(value)) {
      if (field.required || fieldReferenceOf(field)?.constraints?.required)
        return { refused: { code: "required", field: name } };
      continue;
    }
    if (!fieldOptionsOf(field) || Array.isArray(value)) continue;
    const match = fieldOptionOfText(field, text(value));
    if (!("option" in match))
      return { refused: { code: "choice", field: name } };
    if (match.option.inactive)
      return { refused: { code: "inactive", field: name } };
    next[field.key] = match.option.value;
  }

  const merged: Row = storeKey ? { ...before, ...next } : next;
  // (A series' row and its exceptions are one event: they do not overlap each other.)
  const seriesOf = (row: Row) =>
    (series?.field && text(row[series.field])) ||
    (series?.itemKey && text(row[series.itemKey])) ||
    keyOf(row);
  const ownSeries = storeKey || series?.field ? seriesOf(merged) : "";
  const isOwn = (row: Row) =>
    (!!storeKey && (row === before || keyOf(row) === storeKey)) ||
    (!!ownSeries && seriesOf(row) === ownSeries);
  for (const field of schema) {
    const rule = fieldReferenceOf(field)?.constraints?.noOverlap;
    const target = merged[field.key];
    if (!rule || isEmpty(target)) continue;
    const period = collection.periods?.find((one) => one.id === rule);
    const ends = period && periodFields(schema, period);
    if (
      !ends ||
      [field, ...ends].some((one) => isDerivedField(one)) ||
      ![field, ...ends].some((one) => changed(one.key))
    )
      continue;
    const [start, end] = ends;
    // (A row with neither date is not scheduled yet — no period to share.)
    const spanOf = (row: Row) => {
      if (isEmpty(row[start.key]) && isEmpty(row[end.key])) return undefined;
      const span = periodSpanOf(row[start.key], row[end.key], {
        timeZone,
        endIncluded: period.endIncluded,
      });
      return typeof span === "string" ? undefined : span;
    };
    const span = spanOf(merged);
    if (!span) continue;
    for (const row of all) {
      if (text(row[field.key]) !== text(target)) continue;
      if (isOwn(row)) continue;
      const other = spanOf(row);
      if (other && scheduleSpanOverlaps(span, other))
        return {
          refused: { code: "overlap", field: scheduleFieldName(field) },
        };
    }
  }
  return { fields: next };
}

function periodFields(
  schema: readonly CatalogDataField[],
  period: CollectionPeriod,
): [CatalogDataField, CatalogDataField] | undefined {
  const start = schema.find((field) => field.id === period.start);
  const end = schema.find((field) => field.id === period.end);
  return start && end && [start, end];
}

const words = {
  en: {
    required: "Enter a value.",
    choice: "Use one of the field's choices.",
    inactive: "This choice is no longer in use.",
    overlap: "Another event is already in this period.",
    unknown: "No row has this name.",
    ambiguous: "More than one row has this name. Enter its key.",
  },
  ko: {
    required: "값을 입력하세요.",
    choice: "선택지에 있는 값을 입력하세요.",
    inactive: "더 이상 쓰지 않는 선택지입니다.",
    overlap: "이 기간에 이미 다른 일정이 있습니다.",
    unknown: "이 이름의 행이 없습니다.",
    ambiguous: "이 이름의 행이 둘 이상입니다. 이름 대신 key를 입력하세요.",
  },
};
export const scheduleRefusalWords: Readonly<
  Record<string, Record<ScheduleRefusal["code"], string>>
> = words;

/** A refusal as the forms and the drags say it. */
export const scheduleRefusalText = (
  words: Record<ScheduleRefusal["code"], string>,
  { code, field }: ScheduleRefusal,
) => (field ? `${field}: ${words[code]}` : words[code]);
