/**
 * ADR-341 Phase 3 (Decision 2 · 사용자 결정 3) — a bound row's shown values. The list reading
 * (`catalogBoundRows`) registers each row it gives with its collection's display plan; the
 * resolver's display places (a row template's text props, a Table cell) read the shown value, its
 * value places the stored one (HC4). Canvas · Preview · Publish read rows through the same reading,
 * so they show the same text (HC3). Shown values are made when a row is read — the rows drawn.
 */
import type { CatalogDataField } from "../catalog/document/types";
import { fieldOptionLabelText } from "../catalog/document/fieldMeaningValues";
import {
  collectionTitleFieldOf,
  fieldDisplayOf,
  fieldHasDisplay,
  fieldOptionOf,
  fieldOptionsCompared,
  fieldOptionsOf,
  type FieldDisplay,
  type FieldMeaningSource,
} from "./fieldMeaning";
import { fieldReferenceOf } from "./fieldReference";

type PlanField = FieldMeaningSource & { format?: string };

export interface RowDisplayPlan {
  readonly fields: readonly PlanField[];
  readonly byKey: ReadonlyMap<string, PlanField>;
  /** A reference field's key → the row's cell that holds its target's title (`<ref>.<title>`). */
  readonly referenceTitleCells: ReadonlyMap<string, string>;
}

/** The schema of a reference's target (the list reading's sources). */
export type RowDisplayTargets = (collectionId: string) =>
  | {
      readonly schema?: readonly PlanField[];
      readonly keyField?: string;
      readonly titleField?: string;
    }
  | undefined;

/**
 * Once per schema — while each reference's target stays the same (its schema · key · title field:
 * a target table's title field changed is a new plan — ADR-338 `cellPlanOf`'s check).
 */
const plans = new WeakMap<
  readonly unknown[],
  { readonly targets: readonly unknown[]; readonly plan: RowDisplayPlan | null }
>();

/** What a schema alone decides (once per schema array): the meaningful fields, and the references among them. */
const schemaReads = new WeakMap<
  readonly unknown[],
  {
    readonly fields: readonly PlanField[];
    readonly references: readonly {
      readonly field: PlanField;
      readonly collectionId: string;
      readonly keyField: string;
    }[];
  }
>();

function schemaReadOf(schema: readonly PlanField[]) {
  let held = schemaReads.get(schema);
  if (held) return held;
  const fields = schema.filter(fieldHasDisplay);
  const references = fields.flatMap((field) => {
    const reference = fieldReferenceOf(field as CatalogDataField);
    return reference
      ? [
          {
            field,
            collectionId: reference.collectionId,
            keyField: reference.keyField,
          },
        ]
      : [];
  });
  held = { fields, references };
  schemaReads.set(schema, held);
  return held;
}

/**
 * A collection's display plan (once per schema array), or `undefined` when no field declares a
 * meaning — then every place reads the stored values as before (HC6).
 */
export function rowDisplayPlan(
  schema: readonly PlanField[] | undefined,
  targets: RowDisplayTargets,
): RowDisplayPlan | undefined {
  if (!schema?.length) return undefined;
  const { fields, references } = schemaReadOf(schema);
  // (What the plan read of each reference's target — a change of any of them is a new plan.)
  const titles = references.map((reference) => {
    const target = targets(reference.collectionId);
    return {
      target,
      // (The title the plan reads — the reader's answer, compared by key.)
      title: target
        ? collectionTitleFieldOf(target, reference.keyField)
        : undefined,
    };
  });
  const targetsRead = titles.flatMap(({ target, title }) => [
    target?.schema,
    title?.key,
  ]);
  const held = plans.get(schema);
  if (
    held &&
    held.targets.length === targetsRead.length &&
    held.targets.every((item, index) => item === targetsRead[index])
  )
    return held.plan ?? undefined;
  const referenceTitleCells = new Map<string, string>();
  references.forEach(({ field }, index) => {
    const title = titles[index]?.title;
    if (title) referenceTitleCells.set(field.key, `${field.key}.${title.key}`);
  });
  // (A reference field with no target title shows its key — nothing to plan.)
  const referenced = new Set(references.map(({ field }) => field));
  const shown = fields.filter(
    (field) => !referenced.has(field) || referenceTitleCells.has(field.key),
  );
  const plan: RowDisplayPlan | null = shown.length
    ? {
        fields: schema,
        byKey: new Map(shown.map((field) => [field.key, field])),
        referenceTitleCells,
      }
    : null;
  plans.set(schema, { targets: targetsRead, plan });
  return plan ?? undefined;
}

const registered = new WeakMap<object, RowDisplayPlan>();

/** The list reading's mark: this row's values are shown by `plan`. */
export function registerRowDisplay(values: object, plan: RowDisplayPlan): void {
  registered.set(values, plan);
}

export interface RowDisplayValues {
  /** What a display place reads: each meaningful field's shown text, `<key>.value` the stored one. */
  readonly shown: Readonly<Record<string, unknown>>;
  /** What a value place reads: the stored values, `<key>.label` a choice's label. */
  readonly stored: Readonly<Record<string, unknown>>;
  /** The field's shown value, by key (a Table cell · a variant). */
  readonly displays: ReadonlyMap<string, FieldDisplay>;
  readonly plan: RowDisplayPlan;
}
const made = new WeakMap<object, RowDisplayValues>();

/** A row's field as `plan` shows it (a reference's target title beside it), or undefined (as stored). */
export function rowFieldDisplay(
  plan: RowDisplayPlan,
  key: string,
  values: Readonly<Record<string, unknown>>,
): FieldDisplay | undefined {
  const titleCell = plan.referenceTitleCells.get(key);
  return fieldDisplayOf(plan.byKey.get(key), values[key], {
    row: values,
    fields: plan.fields,
    ...(titleCell !== undefined
      ? { referenceTitle: values[titleCell] ?? "" }
      : {}),
  });
}

/**
 * A registered row's shown and stored values (made once per row values object), or `undefined`
 * (a row no plan marks — read its values as they are).
 */
export function rowDisplayValues(
  values: Readonly<Record<string, unknown>>,
): RowDisplayValues | undefined {
  const plan = registered.get(values);
  if (!plan) return undefined;
  const held = made.get(values);
  // (The same values marked again with a new plan — a changed definition — are shown anew.)
  if (held?.plan === plan) return held;
  const shown: Record<string, unknown> = { ...values };
  const stored: Record<string, unknown> = { ...values };
  const displays = new Map<string, FieldDisplay>();
  for (const [key, field] of plan.byKey) {
    const value = values[key];
    const display = rowFieldDisplay(plan, key, values);
    if (!display) continue;
    displays.set(key, display);
    shown[key] = display.text;
    // (A field of the row's own named `<key>.value` · `<key>.label` keeps its value — ADR-338's rule.)
    if (!(`${key}.value` in values)) shown[`${key}.value`] = value;
    if (fieldOptionsOf(field) && !(`${key}.label` in values)) {
      const option = fieldOptionOf(field, value);
      const label = option ? fieldOptionLabelText(option) : value;
      shown[`${key}.label`] = label;
      stored[`${key}.label`] = label;
    }
    if (!(`${key}.value` in values)) stored[`${key}.value`] = value;
  }
  const out: RowDisplayValues = { shown, stored, displays, plan };
  made.set(values, out);
  return out;
}

/** 사용자 결정 8 — how many stored values are outside their field's choices (each row, each field). */
export function rowMissingOptions(
  rows: readonly unknown[],
  plan: RowDisplayPlan | undefined,
): number {
  if (!plan) return 0;
  const choices = [...plan.byKey.values()].filter((field) =>
    fieldOptionsOf(field),
  );
  if (!choices.length) return 0;
  let missing = 0;
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    for (const field of choices) {
      const value = (row as Record<string, unknown>)[field.key];
      missing += fieldOptionsCompared(
        field,
        Array.isArray(value) ? value : [value],
      ).outside;
    }
  }
  return missing;
}
