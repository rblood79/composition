/**
 * ADR-338 Decision 3 — reference cells: where a collection's rows are read for a list, each
 * reference field's target values are written beside it on copies of the rows — flat keys
 * `<field key>.<target field key>` (what `{team.name}`, a Column `team.name` and a Chart field
 * read). One step, never stored: the store · the saves · a rule's item read the source rows
 * (`computedRowSource`).
 *
 * The 「Page」 field is one case (ADR-337 Decision 5): its target is the Pages system collection,
 * its cells are `name` · `route`, they stand over a value of the same name, and a row whose page is
 * gone leaves the list. Any other reference keeps the row (an empty value — ADR-284 Decision 4) and
 * the row's own value of that name (also an empty one). Both count the rows whose target is gone.
 */
import { registerFieldPath } from "@composition/rendering";
import { fieldReferenceOf, type FieldReference } from "./fieldReference";
import { computedCopyOf } from "./formula/compute";
import { isPageField, PAGE_FIELD_VALUES } from "./pageField";
import {
  viewCellOf,
  viewRunSchema,
  viewTargetMatch,
  type ViewRunCollection,
  type ViewRunField,
} from "./view/evaluate";

type SchemaField = NonNullable<Parameters<typeof viewRunSchema>[0]>[number];
export type ReferenceTargets = (
  collectionId: string,
) => ViewRunCollection | undefined;

/** A reference cell as a field of the rows (no `id`: it is not a field of the collection). */
export interface ReferenceCellField {
  readonly key: string;
  readonly type?: string;
  /** The reference field's id, then the target field's (a view's path — without prefixes). */
  readonly path: readonly [string, string];
  /** The two fields' names as a picker shows them. */
  readonly steps: readonly [string, string];
}

interface CellSource {
  readonly fieldId: string;
  readonly key: string;
  readonly page: boolean;
  readonly reference: FieldReference;
  readonly cells: readonly { key: string; field: ViewRunField }[];
}
/** What a schema's reference fields read, whatever the rows are now. */
interface CellPlan {
  readonly sources: readonly CellSource[];
  readonly fields: readonly ReferenceCellField[];
  /** The schema with the cells among its fields (they have no `id`; each knows its path). */
  readonly schema: readonly (SchemaField & {
    readonly path?: readonly string[];
  })[];
  readonly signature: string;
}
const plans = new WeakMap<
  readonly SchemaField[],
  { targets: readonly unknown[]; plan: CellPlan | undefined }
>();

/** The plan of a schema (kept while it and its targets' schemas stay — every read asks for it). */
function cellPlanOf(
  schema: readonly SchemaField[] | undefined,
  targets: ReferenceTargets,
): CellPlan | undefined {
  if (!schema) return undefined;
  const references = viewRunSchema(schema).flatMap((field) => {
    const reference = fieldReferenceOf(field);
    return reference
      ? [{ field, reference, target: targets(reference.collectionId)?.schema }]
      : [];
  });
  const before = plans.get(schema);
  if (
    before &&
    before.targets.length === references.length &&
    references.every(({ target }, index) => target === before.targets[index])
  )
    return before.plan;
  const own = new Set(schema.map((field) => field.key));
  const fields: ReferenceCellField[] = [];
  const sources = references.map(({ field, reference, target }): CellSource => {
    const page = isPageField(field);
    // (Not the key it matches — the row holds that value — nor a further reference: one step.)
    const cells = (target ?? [])
      .filter((step) =>
        page
          ? (PAGE_FIELD_VALUES as readonly string[]).includes(step.key)
          : !fieldReferenceOf(step) &&
            step.id !== reference.keyField &&
            // (ADR-343 — a target's rollup is read from its own rows, not through a reference.)
            !step.rollup &&
            !step.limitPart,
      )
      .map((step) => ({ key: `${field.key}.${step.key}`, field: step }));
    for (const cell of cells)
      if (!own.has(cell.key))
        fields.push({
          key: cell.key,
          ...(cell.field.type ? { type: cell.field.type } : {}),
          path: [field.id, cell.field.id],
          steps: [field.key, cell.field.key],
        });
    return { fieldId: field.id, key: field.key, page, reference, cells };
  });
  const plan: CellPlan | undefined = sources.length
    ? {
        sources,
        fields,
        schema: [
          ...schema,
          // (ADR-343 Decision 7 — a cell knows it is read through a reference: its sum repeats a target.)
          ...fields.map(({ key, type, path }) => ({
            key,
            ...(type ? { type } : {}),
            path,
          })),
        ],
        signature: JSON.stringify(
          sources.map((source) => [
            source.key,
            source.page,
            source.reference,
            source.cells.map((cell) => [cell.key, cell.field.key]),
          ]),
        ),
      }
    : undefined;
  plans.set(schema, { targets: references.map(({ target }) => target), plan });
  return plan;
}

/** The cells a schema's reference fields give (a name the schema has already is that field's). */
export const referenceCellFields = (
  schema: readonly SchemaField[] | undefined,
  targets: ReferenceTargets,
): readonly ReferenceCellField[] => cellPlanOf(schema, targets)?.fields ?? [];

/**
 * Register the cells a stored `{#<reference field id>.#<target field id>}` reads (Decision 7) — where
 * a collection is read for a list, as its own fields are (`registerFieldIds`). Only the two ids
 * together: a target's field id alone would take another collection's stored `{#<id>}`.
 */
export function registerReferenceCells(
  schema: readonly SchemaField[] | undefined,
  targets: ReferenceTargets,
): void {
  for (const source of cellPlanOf(schema, targets)?.sources ?? [])
    for (const cell of source.cells)
      registerFieldPath(source.fieldId, cell.field.id, cell.key);
}

/** The schema of rows with their cells: its own fields, then the cells (the same array while it stays). */
export const withReferenceCellFields = (
  schema: readonly SchemaField[] | undefined,
  targets: ReferenceTargets,
):
  | readonly (SchemaField & { readonly path?: readonly string[] })[]
  | undefined => cellPlanOf(schema, targets)?.schema ?? schema;

export interface ReferenceCells {
  /** The rows with their reference cells (the rows whose page is gone left out). */
  readonly rows: readonly unknown[];
  /** The rows left out: a page field names a page that is not there. */
  readonly missingPages: number;
  /** The rows kept whose reference finds no target row (their cells are empty). */
  readonly missingTargets: number;
  /**
   * ADR-347 Decision 2 — the rows kept whose reference value more than one target row holds (their
   * cells are empty: the value is attributed to none of them — not to the first).
   */
  readonly ambiguousTargets: number;
  /** The first few such keys (Decision 4 — the panel's one line): target · key · rows holding it. */
  readonly ambiguousKeys: readonly ReferenceAmbiguousKey[];
}

/** ADR-347 Decision 4 — a key more than one target row holds. */
export interface ReferenceAmbiguousKey {
  readonly collectionId: string;
  readonly key: string;
  readonly rows: number;
}
/** How many ambiguous keys a reading names (the count stands for the rest). */
const AMBIGUOUS_KEYS_SHOWN = 5;

/** A value's cells, none (its target row is gone), or the rows that hold it when more than one does. */
const AMBIGUOUS: unique symbol = Symbol("ambiguous");
type CellsRead =
  Record<string, unknown> | { readonly [AMBIGUOUS]: number } | undefined;

const isEmpty = (value: unknown) =>
  value === undefined || value === null || value === "";
const NO_ROWS: readonly unknown[] = [];

const held = new WeakMap<
  readonly unknown[],
  Map<string, { targets: readonly unknown[]; result: ReferenceCells }>
>();

/**
 * The rows as a list reads them: the same array while the rows · each target's rows · the fields
 * stay (a view's and a sort's memo key on the rows). `undefined` = no reference field (read the
 * rows as they are). `childrenKey` = the field holding a row's child rows — they get their cells too.
 * A target not loaded yet · not in the document · without its key field gives no cell and is not counted (an absent Pages
 * collection has no page: every named one is gone — loud).
 */
export function withReferenceCells(
  rows: readonly unknown[],
  schema: readonly SchemaField[] | undefined,
  targets: ReferenceTargets,
  childrenKey?: string,
): ReferenceCells | undefined {
  const plan = cellPlanOf(schema, targets);
  if (!plan) return undefined;
  const sources = plan.sources.flatMap((source) => {
    const { reference } = source;
    const target = targets(reference.collectionId);
    const matchOf = target && viewTargetMatch(target, reference.keyField);
    return source.page || (matchOf && target.loaded !== false)
      ? [
          {
            ...source,
            rows: target?.rows ?? NO_ROWS,
            matchOf,
            partial: target?.partial === true,
          },
        ]
      : [];
  });
  if (!sources.length) return undefined;
  const signature = `${childrenKey ?? ""}|${sources.map((source) => source.key).join()}|${plan.signature}`;
  let runs = held.get(rows);
  const before = runs?.get(signature);
  if (before?.targets.every((at, index) => at === sources[index]!.rows))
    return before.result;

  // (A target row's cells are made once — many rows point at one — under this field's keys.)
  // (ADR-347 — a key more than one target row holds gives no cells and is told apart from a gone one.)
  const readers = sources.map(
    ({ key, page, cells, matchOf, partial, reference }) => {
      const made = new Map<unknown, CellsRead>();
      return {
        key,
        page,
        partial,
        collectionId: reference.collectionId,
        cellsOf(value: unknown): CellsRead {
          if (made.has(value)) return made.get(value);
          const match = matchOf?.(value);
          const out: CellsRead =
            match?.kind === "row"
              ? Object.fromEntries(
                  cells.map((cell) => [
                    cell.key,
                    viewCellOf(match.row, cell.field),
                  ]),
                )
              : match?.kind === "ambiguous"
                ? { [AMBIGUOUS]: match.rows }
                : undefined;
          made.set(value, out);
          return out;
        },
      };
    },
  );
  let missingPages = 0;
  let missingTargets = 0;
  let ambiguousTargets = 0;
  const ambiguousKeys: ReferenceAmbiguousKey[] = [];
  const named = new Set<string>();
  const visit = (list: readonly unknown[]): unknown[] => {
    const out: unknown[] = [];
    for (const row of list) {
      if (row === null || typeof row !== "object" || Array.isArray(row)) {
        out.push(row);
        continue;
      }
      const record = row as Record<string, unknown>;
      let shown: Record<string, unknown> | undefined;
      let pageCells: Record<string, unknown> | undefined;
      let gonePage = false;
      let goneTarget = false;
      let ambiguous = false;
      for (const reader of readers) {
        const value = record[reader.key];
        if (isEmpty(value)) continue;
        const read = reader.cellsOf(value);
        if (read && AMBIGUOUS in read) {
          ambiguous = true;
          const name = `${reader.collectionId}\u0000${String(value)}`;
          if (ambiguousKeys.length < AMBIGUOUS_KEYS_SHOWN && !named.has(name)) {
            named.add(name);
            ambiguousKeys.push({
              collectionId: reader.collectionId,
              key: String(value),
              rows: read[AMBIGUOUS],
            });
          }
          continue;
        }
        const cells = read;
        if (!cells) {
          if (reader.page) {
            gonePage = true;
            break;
          }
          if (!reader.partial) goneTarget = true;
        } else if (reader.page)
          pageCells = pageCells ? { ...pageCells, ...cells } : cells;
        else shown = shown ? { ...shown, ...cells } : cells;
      }
      if (gonePage) {
        missingPages += 1;
        continue;
      }
      if (goneTarget) missingTargets += 1;
      if (ambiguous) ambiguousTargets += 1;
      // (Spreads, not writes key by key: a third of the time on 10,000 rows. The row stands over the
      //  cells — its own value of a name stays, an empty one too — and a page's cells over the row.)
      let copy: Record<string, unknown> | undefined =
        shown || pageCells
          ? { ...record, ...shown, ...record, ...pageCells }
          : undefined;
      const children = childrenKey ? record[childrenKey] : undefined;
      if (Array.isArray(children) && children.length) {
        const nested = visit(children);
        if (
          nested.length !== children.length ||
          nested.some((child, index) => child !== children[index])
        )
          (copy ??= { ...record })[childrenKey!] = nested;
      }
      out.push(copy ? computedCopyOf(record, copy) : row);
    }
    return out;
  };
  const read = visit(rows);
  const result: ReferenceCells = {
    rows: read,
    missingPages,
    missingTargets,
    ambiguousTargets,
    ambiguousKeys,
  };
  if (!runs) held.set(rows, (runs = new Map()));
  if (runs.size >= 4) runs.delete(runs.keys().next().value!);
  runs.set(signature, {
    targets: sources.map((source) => source.rows),
    result,
  });
  return result;
}
