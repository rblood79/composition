import { sharedDefinitionSources } from "../../collections/sharedDefinitions";
import { catalogGanttTableOf, catalogIsGantt } from "../document/ganttIdentity";
import { fieldOptionLabelText } from "../document/fieldMeaningValues";
import { buildCollectionRowTemplateItem } from "../../collections/fieldTemplate";
import {
  resolveBoundCollection,
  resolveField,
} from "../../collections/resolveBoundCollection";
import {
  COLLECTION_ROW_PROJECTION_WINDOW_LIMIT,
  getFlatProjectionRows,
  getItemKey,
  parentRowsToTree,
  readDataBindingRows,
  resolveFieldRoles,
  toItemProjectionRow,
  type CollectionDataSource,
} from "../../collections/resolveCollectionItems";
import { type DataBindingValue } from "../../types/collection.types";
import {
  CATALOG_UNAVAILABLE_END_FIELD,
  CATALOG_UNAVAILABLE_FIELD,
  catalogUnavailableRowDates,
} from "../document/unavailableDates";
import type {
  CatalogBoundRow,
  CatalogBoundRows,
  CatalogRowBinding,
  CatalogViewResultMeta,
} from "../resolution/resolver";
import {
  runViewQueries,
  viewResultSchema,
  withoutRefusedAggregates,
  viewFieldOf,
  viewRunReferences,
  viewRelationAmbiguous,
  viewRunSchema,
  viewTargetMatch,
  type ViewRunCollection,
  type ViewRunField,
  type ViewRunInput,
  type ViewRunResult,
} from "../../collections/view/evaluate";
import {
  formulaCellErrors,
  computedRowSource,
  hasFormula,
  withComputedCells,
} from "../../collections/formula/compute";
import { bindsHierarchy } from "../../collections/hierarchy";
import {
  judgeHierarchy,
  shownHierarchy,
  type HierarchyJudgment,
} from "../../collections/hierarchyRows";
import { storeKeyOf } from "./collectionStoreKeys";
import { collectionRowKeyOf } from "./cascaderLevels";
import { formulaRuntimeSync } from "../../collections/formula/engine";
import { resolveCollectionSnapshot } from "../../collections/collectionSnapshot";
import {
  fieldDisplayOf,
  type FieldMeaningSource,
  fieldOptionSortOf,
  fieldOptionsOf,
  fieldsDeclareAggregateMeaning,
  scheduleColorOf,
} from "../../collections/fieldMeaning";
import {
  registerRowDisplay,
  rowDisplayPlan,
  rowFieldDisplay,
  rowMissingOptions,
  type RowDisplayPlan,
} from "../../collections/rowDisplay";
import {
  registerReferenceCells,
  withReferenceCellFields,
  withReferenceCells,
  type ReferenceAmbiguousKey,
  type ReferenceCells,
} from "../../collections/referenceCells";
import { fieldReferenceOf } from "../../collections/fieldReference";
import { catalogRowQueryResolve, type CatalogRowQuery } from "./viewQuery";
import { catalogViewClock } from "./viewClock";
import {
  hasLimitParts,
  limitReaderOf,
  registerRowLimits,
  withLimitCells,
} from "../../collections/limitCells";
import {
  hasRollupFields,
  rollupAmbiguousCells,
  rollupParentKeysShared,
  rollupExcludedOptions,
  rollupRefusedCells,
  withRollupCells,
} from "../../collections/rollupCells";
import { catalogFilterItemsResolved } from "./filterRelativeDates";
import { viewSortOrder } from "../../collections/view/sortOrder";
import {
  resolveDateAxisRoles,
  type DateAxisFieldKeys,
  type DateAxisRole,
} from "../../collections/dateAxisRoles";
import {
  viewRowsPassing,
  viewRowsPassingGroup,
  type ViewRowTest,
} from "../../collections/view/rowFilter";
import { viewRowTestGroupOf } from "../../collections/view/rowTests";
import { catalogFilterTreeConditions } from "./filterScope";
import type { CatalogRowSorts } from "./tableSort";
import {
  catalogTreeAggregateRows,
  type CatalogTreeScope,
} from "./treeAggregateScope";
import {
  CATALOG_GROUP_PLACEHOLDER_SUFFIX,
  type CatalogRowPins,
  type CatalogRowSlices,
  type CatalogRowTree,
} from "./tableRowSlices";
import {
  catalogAggregateValue,
  catalogServedAggregateValue,
} from "./aggregateCell";
import {
  catalogGroupBoundRows,
  catalogServedGroupBoundRows,
} from "./tableGroupRows";
import type {
  CatalogReader,
  DataBindingRef,
  DataCollectionId,
  DataFieldId,
  EditTarget,
  FieldOption,
  NodeId,
  ViewQuery,
} from "../document/types";

/**
 * ADR-248 Phase 4e-4e: a node's data binding in the catalog document — the typed `binding`
 * (`DataBindingRef`) holds the collection and the fieldMap's fields as references (`data:collection:…`
 * · `data:field:…`; H1: the collections themselves stay in the data store). The Properties binding
 * picker keeps its value shape (`DataBindingValue`, source `dataTable`); these convert between the
 * two, and the Data panel's usage counts read the graph's collection index.
 */

const COLLECTION = "data:collection:";
const FIELD = "data:field:";
/** The reference id pattern the catalog validator takes after the prefix. */
const REF_ID = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

export const catalogCollectionId = (collectionId: string): DataCollectionId =>
  `${COLLECTION}${collectionId}` as DataCollectionId;
export const dataCollectionIdOf = (ref: string): string =>
  ref.startsWith(COLLECTION) ? ref.slice(COLLECTION.length) : ref;

/**
 * The picker value as a binding reference: `undefined` = no binding (clear), `null` = a value the
 * document cannot hold (a non-table source, or ids outside the reference pattern).
 */
export function catalogBindingRef(
  value: DataBindingValue | undefined,
): DataBindingRef | undefined | null {
  if (!value) return undefined;
  if (value.source !== "dataTable" || !value.collectionId) return null;
  if (!REF_ID.test(value.collectionId)) return null;
  const fieldMap: Record<string, DataFieldId> = {};
  for (const [role, fieldId] of Object.entries(value.fieldMap ?? {})) {
    if (typeof fieldId !== "string" || !REF_ID.test(fieldId)) return null;
    fieldMap[role] = `${FIELD}${fieldId}` as DataFieldId;
  }
  if (value.options !== undefined && !REF_ID.test(value.options)) return null;
  if (
    value.related &&
    !(
      REF_ID.test(value.related.fieldId) &&
      REF_ID.test(value.related.rowFieldId)
    )
  )
    return null;
  return {
    collectionId: catalogCollectionId(value.collectionId),
    fieldMap,
    ...(typeof value.key === "string" && value.key.trim()
      ? { key: value.key.trim() }
      : {}),
    ...(value.options !== undefined &&
    !(typeof value.key === "string" && value.key.trim())
      ? { options: `${FIELD}${value.options}` as DataFieldId }
      : {}),
    ...(value.related
      ? {
          view: {
            where: {
              id: "where",
              op: "and" as const,
              items: [
                {
                  id: "related",
                  fields: [[`${FIELD}${value.related.fieldId}` as DataFieldId]],
                  op: "equals" as const,
                  value: `!row.${value.related.rowFieldId}`,
                },
              ],
            },
          },
        }
      : {}),
  };
}

/** A binding reference as the picker value (`name` = the collection's, when known). */
export function catalogBindingValue(
  ref: DataBindingRef | undefined,
  name = "",
): DataBindingValue | undefined {
  if (!ref) return undefined;
  const fieldMap = Object.fromEntries(
    Object.entries(ref.fieldMap).map(([role, fieldId]) => [
      role,
      fieldId.slice(FIELD.length),
    ]),
  );
  return {
    source: "dataTable",
    collectionId: dataCollectionIdOf(ref.collectionId),
    name,
    ...(Object.keys(fieldMap).length ? { fieldMap } : {}),
    ...(ref.key !== undefined ? { key: ref.key } : {}),
    ...(ref.options !== undefined
      ? { options: ref.options.slice(FIELD.length) }
      : {}),
  };
}

/**
 * Selecting a Gantt binds its Table (ADR-334 사용자 결정 1 — the field is the Gantt's, the binding
 * is stored on the Table that displays the rows). A Gantt with no single Table keeps its target.
 */
export function catalogBindingTarget(
  graph: CatalogReader,
  target: EditTarget,
): EditTarget {
  if (target.kind !== "node") return target;
  const node = graph.getEntry(target.id);
  if (node?.kind !== "node" || !catalogIsGantt(graph, node)) return target;
  const table = catalogGanttTableOf(graph, node);
  return table ? { ...target, id: table.id } : target;
}

/** The owned node's binding (a template position has none of its own). */
export function catalogTargetBinding(
  graph: CatalogReader,
  target: EditTarget,
): DataBindingRef | undefined {
  if (target.kind !== "node") return undefined;
  const owner = catalogBindingTarget(graph, target);
  const node = owner.kind === "node" && graph.getEntry(owner.id);
  return node && node.kind === "node" ? node.binding : undefined;
}

interface CollectionIndexReader extends CatalogReader {
  bindingsOf(collectionId: string): ReadonlySet<string>;
}

/** Collection id (data store id) → the number of nodes bound to it (the graph's index). */
export function catalogCollectionUsage(
  graph: CollectionIndexReader,
  collectionIds: Iterable<string>,
): Map<string, number> {
  const usage = new Map<string, number>();
  for (const id of collectionIds) {
    const count = graph.bindingsOf(catalogCollectionId(id)).size;
    if (count) usage.set(id, count);
  }
  return usage;
}

/**
 * The elements a field's usage is read from (`resolveFieldUsage`): the nodes bound to the
 * collection and their owned subtrees, each with its own plain prop values and its binding in the
 * picker shape. Other nodes cannot use a collection's field (a template reads its own collection).
 */
export function catalogFieldUsageElements(
  graph: CollectionIndexReader,
  collectionId: string,
): {
  id: NodeId;
  type: string;
  props: Record<string, unknown>;
  dataBinding?: DataBindingValue;
}[] {
  const out: ReturnType<typeof catalogFieldUsageElements> = [];
  const seen = new Set<string>();
  const visit = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    const node = graph.getEntry(id);
    if (node?.kind !== "node") return;
    const props: Record<string, unknown> = {};
    for (const [key, write] of Object.entries(node.props))
      if (write.kind === "set") props[key] = write.value;
    const binding = catalogBindingValue(node.binding);
    out.push({
      id: node.id,
      type: node.definitionId,
      props,
      ...(binding ? { dataBinding: binding } : {}),
    });
    node.children.forEach(visit);
  };
  graph.bindingsOf(catalogCollectionId(collectionId)).forEach(visit);
  return out;
}

/**
 * ADR-347 Decision 2 (리뷰 Round 1 h1) — a stored related list: a view condition of the relation shape
 * (`viewRelationReadOf` — `equals` on one reference field, value `!row.<its key field>`) whose outer
 * key resolves to one more than one target row holds. Read before a served answer is taken.
 */
function relationListAmbiguous(
  ref: CatalogRowBinding,
  schema: readonly ViewRunField[],
  references: NonNullable<ViewRunInput["references"]>,
): boolean {
  const query = ref.query;
  if (!query?.queries.length) return false;
  const resolve = catalogRowQueryResolve(query);
  const input = { schema, references };
  // (The views until one groups read the collection's own fields — a related condition is one of them.)
  for (const view of query.queries) {
    if (
      catalogFilterTreeConditions(view.where).some((item) =>
        viewRelationAmbiguous(item, resolve(item.value)?.value, input),
      )
    )
      return true;
    if (view.groupBy || view.aggregates) break;
  }
  return false;
}

/**
 * ADR-347 Decision 2 (리뷰 Round 1 h1) — a 「Referencing rows' count」 read for the row around it: a
 * one-item binding whose view groups by one reference field F, its key read from that row's field K
 * (`keyFromRow` — the resolver records it), K the field of F's target the reference matches (what
 * `catalogReferenceCountCommand` stores — `{K}`). True when the key is one more than one target row
 * holds. A key written as it is or read from a variable is no row's: it reads as before.
 */
function relationCountAmbiguous(
  ref: CatalogRowBinding,
  schema: readonly ViewRunField[],
  references: NonNullable<ViewRunInput["references"]>,
): boolean {
  const grouped = ref.query?.queries.at(-1)?.groupBy;
  if (!ref.keyFromRow || grouped?.length !== 1 || grouped[0]!.length !== 1)
    return false;
  const step = grouped[0]![0]!.replace(/^data:field:/, "");
  const reference = fieldReferenceOf(schema.find((item) => item.id === step));
  const target = reference && references(reference.collectionId);
  const key =
    target &&
    target.schema.find(
      (item) => item.id === reference.keyField.replace(/^data:field:/, ""),
    );
  if (!key || key.key !== ref.keyFromRow) return false;
  return (
    viewTargetMatch(target, reference.keyField)?.(ref.key).kind === "ambiguous"
  );
}

/**
 * ADR-338 Decision 3 — a collection with reference fields (a 「Page」 field is one) as its lists read
 * it: its rows with each reference's target values beside it (`withReferenceCells`), and those cells
 * among its fields (no `id` — a Column · a sort finds one by its key, an id index and a view do not
 * see it). Rows not loaded yet stay as they are. `cells` = the same reading of rows that arrive
 * apart from the collection's own (a server's pinned rows · a server group's rows). Undefined = no
 * reference field.
 */
function referenceCellsTable(
  table: CollectionDataSource,
  sources: readonly CollectionDataSource[],
  childrenKey?: string,
):
  | {
      table: CollectionDataSource;
      read: ReferenceCells | undefined;
      cells: (rows: readonly unknown[]) => ReferenceCells | undefined;
    }
  | undefined {
  if (!(table.schema ?? []).some(fieldReferenceOf)) return undefined;
  const targets = viewRunReferences(sources);
  registerReferenceCells(table.schema, targets);
  const cells = (rows: readonly unknown[]) =>
    withReferenceCells(rows, table.schema, targets, childrenKey);
  const snapshot = resolveCollectionSnapshot(table);
  const read = snapshot.status === "success" ? cells(snapshot.data) : undefined;
  return {
    read,
    cells,
    // (The rows in the slot they came from: an API collection stays one — a view reads
    //  `useMockData` as 「the whole data」, ADR-337 판독 Round 5.)
    table: {
      ...table,
      schema: withReferenceCellFields(table.schema, targets),
      ...(read
        ? table.useMockData
          ? { mockData: read.rows as never }
          : { runtimeData: read.rows as never }
        : {}),
    },
  };
}
/**
 * ADR-343 Decision 6 — the reader of a collection's rollup cells (`withRollupCells`): the rows given
 * (its own, or rows that arrive apart — a server's children · pinned rows) with each rollup's cell.
 * One reader for both, so a row reads the same value whichever way it came. Undefined = no rollup
 * field.
 */
function rollupInputsOf(
  table: CollectionDataSource,
  sources: readonly CollectionDataSource[],
  now?: number,
) {
  const schema = viewRunSchema(table.schema);
  if (!hasRollupFields(schema)) return undefined;
  // (ADR-343 Phase 5 — a rollup over a child's grade · remaining · ratio reads the child's rows
  //  with their limit cells.)
  const targets = viewRunReferences(sources, withLimitCells);
  // (A collection an API fills keeps the value the server gave on a row; converted sample rows
  //  recompute — ADR-343 Decision 8 "API 값은 실행 화면도".)
  const clock = {
    ...(now !== undefined ? { now } : {}),
    ...(table.useMockData ? {} : { serverFirst: true }),
  };
  // (ADR-347 Decision 2 — a parent key is judged one row's or more among the rows the forward side
  //  finds target rows in (`viewRunReferences`: the collection's whole reference read when the
  //  session holds one — every page, unfiltered — else its received rows): both directions read
  //  one index. Rows that arrive apart have no siblings of their own.)
  const own = resolveCollectionSnapshot(table);
  const parents =
    table.referenceRows?.rows ??
    (own.status === "success" ? own.data : undefined);
  return { schema, targets, clock, parents };
}

function rollupRowsReader(
  table: CollectionDataSource,
  sources: readonly CollectionDataSource[],
  now?: number,
): ((rows: readonly unknown[]) => readonly unknown[]) | undefined {
  const inputs = rollupInputsOf(table, sources, now);
  if (!inputs) return undefined;
  const { schema, targets, clock, parents } = inputs;
  return (rows) =>
    withRollupCells(rows, schema, targets, {
      ...clock,
      ...(parents ? { parents } : {}),
    });
}

/**
 * ADR-343 Decision 8 — the reader of a collection's limit parts' cells (grade · remaining · ratio),
 * after the reference and rollup cells (a value may be a rollup · a limit a field of a row it points
 * at). A value the server put on an API row stands, as a rollup's does. Undefined = no limit part.
 */
function limitRowsReader(
  table: CollectionDataSource,
  sources: readonly CollectionDataSource[],
): ((rows: readonly unknown[]) => readonly unknown[]) | undefined {
  const schema = viewRunSchema(table.schema);
  if (!hasLimitParts(schema)) return undefined;
  const { targets, options } = limitInputsOf(table, sources);
  return (rows) => withLimitCells(rows, schema, targets, options);
}

function limitInputsOf(
  table: CollectionDataSource,
  sources: readonly CollectionDataSource[],
) {
  return {
    targets: viewRunReferences(sources, withLimitCells),
    options: table.useMockData ? {} : { serverFirst: true },
  };
}

/** The collection with its rows read by `read`, in the slot they came from (undefined = not loaded). */
function tableReadBy(
  table: CollectionDataSource,
  read: ((rows: readonly unknown[]) => readonly unknown[]) | undefined,
): CollectionDataSource | undefined {
  if (!read) return undefined;
  const snapshot = resolveCollectionSnapshot(table);
  if (snapshot.status !== "success") return undefined;
  const rows = read(snapshot.data);
  return {
    ...table,
    ...(table.useMockData
      ? { mockData: rows as never }
      : { runtimeData: rows as never }),
  };
}

/** ADR-343 Decision 6 — a collection with rollup fields as its lists read it. */
function rollupCellsTable(
  table: CollectionDataSource,
  sources: readonly CollectionDataSource[],
  now?: number,
): CollectionDataSource | undefined {
  return tableReadBy(table, rollupRowsReader(table, sources, now));
}

/**
 * ADR-338 Decision 4 — the rows of `table` whose reference finds no target (the panels' counts):
 * `pages` left out of a list (their page is gone), `targets` shown with empty values. ADR-347
 * Decision 4 — `ambiguous` = the rows whose reference value more than one target row holds (with
 * the first such keys), `ambiguousRollups` = the rollup cells left empty because the row's own key
 * is more than one row's.
 */
export function catalogMissingTargets(
  table: CollectionDataSource,
  sources: readonly CollectionDataSource[],
): {
  pages: number;
  targets: number;
  ambiguous: number;
  ambiguousKeys: readonly ReferenceAmbiguousKey[];
  ambiguousRollups: number;
  options: number;
  excludedOptions: number;
  refusedRollups: number;
} {
  const referenced = referenceCellsTable(table, sources);
  const read = referenced?.read;
  // (A rollup over an input field: a least · most may skip values outside the choices, any fold may
  //  be refused by the input's constraints — ADR-341 Decision 1. ADR-347 — any rollup may be left
  //  empty by a parent key two rows hold: a count-only rollup is read only then.)
  const rolling = referenced?.table ?? table;
  const inputs = rollupInputsOf(rolling, sources);
  const rolled =
    !!inputs &&
    (inputs.schema.some(({ rollup }) => !!rollup?.field) ||
      (!!inputs.parents &&
        rollupParentKeysShared(
          inputs.schema,
          inputs.targets,
          inputs.parents,
        ))) &&
    rollupCellsTable(rolling, sources);
  const rolledRows = rolled ? resolveCollectionSnapshot(rolled).data : [];
  // (ADR-341 사용자 결정 8 — the stored values outside their choices, the same count the lists hold.)
  const plan = rowDisplayPlan(table.schema, (id) =>
    sources.find((source) => source.id === id),
  );
  return {
    excludedOptions: rollupExcludedOptions(rolledRows),
    refusedRollups: rollupRefusedCells(rolledRows),
    ambiguousRollups: rollupAmbiguousCells(rolledRows),
    pages: read?.missingPages ?? 0,
    targets: read?.missingTargets ?? 0,
    ambiguous: read?.ambiguousTargets ?? 0,
    ambiguousKeys: read?.ambiguousKeys ?? [],
    options: plan
      ? rowMissingOptionsOf(
          read?.rows ?? resolveCollectionSnapshot(table).data,
          plan,
        )
      : 0,
  };
}

/**
 * The data rows a binding shows (ADR-248 4e-4e): the collection's current rows (mock or runtime,
 * `resolveCollectionSnapshot`) through the old projection row reader (label/description/icon/
 * value heuristics and `fieldMap` roles), at most the old window limit. `undefined` = the
 * collection is not loaded (the template items stay). Duplicate keys get their index.
 * `kind: "records"` = the collection's own records, every row (the old Canvas Chart's
 * `readDataBindingRows` — the chart model caps its rows itself). A `key` (already resolved — the
 * composition root resolves the binding's template) gives that one item (`useListData.getItem`,
 * past the window), or an empty item when no item has it.
 */
/**
 * ADR-341 Decision 4 — the collection of a field's active choices: `value` · `label` · `tone` · `color`
 * rows keyed by value (the same bound rows pipeline reads it — a list's items, a Select's options).
 */
function optionRowsSource(
  ref: CatalogRowBinding,
  given: readonly CollectionDataSource[],
): { original: CollectionDataSource; table: CollectionDataSource } | undefined {
  const plain = catalogBindingValue(ref);
  const found = plain && resolveBoundCollection(plain, given);
  if (!found || !ref.options) return undefined;
  const fieldId = ref.options.replace(/^data:field:/, "");
  const field = (found.schema ?? []).find((item) => item.id === fieldId);
  const choices = fieldOptionsOf(field as never);
  if (!choices) return undefined;
  // (An inactive choice stays in the rows, disabled: a cell holding it still shows its label, new
  //  input cannot pick it — `fieldMap.disabled`, below.)
  const rows = choices.options.map((option) => ({
    value: option.value,
    label: fieldOptionLabelText(option),
    tone: option.tone ?? null,
    color: option.color ?? null,
    inactive: option.inactive === true,
  }));
  return {
    original: found,
    table: {
      ...found,
      schema: [
        { id: "f-option-value", key: "value", type: field!.type },
        { id: "f-option-label", key: "label", type: "string" },
        { id: "f-option-tone", key: "tone", type: "string" },
        { id: "f-option-color", key: "color", type: "string" },
        { id: "f-option-inactive", key: "inactive", type: "boolean" },
      ] as never,
      mockData: rows as never,
      useMockData: true,
      status: "success" as const,
      keyField: "f-option-value",
    } as CollectionDataSource,
  };
}

function rowsBeforeLimits(
  table: CollectionDataSource,
  sources: readonly CollectionDataSource[],
  childrenKey?: string,
  now?: number,
) {
  const referenced = referenceCellsTable(table, sources, childrenKey);
  const withReferences = referenced?.table ?? table;
  const rollRows = rollupRowsReader(
    withReferences,
    referenced
      ? sources.map((source) => (source === table ? withReferences : source))
      : sources,
    now,
  );
  const rolled = tableReadBy(withReferences, rollRows);
  const withRollups = rolled ?? withReferences;
  return {
    referenced,
    rolled,
    rollRows,
    withRollups,
    sources:
      referenced || rolled
        ? sources.map((source) => (source === table ? withRollups : source))
        : sources,
  };
}

/** Data checks read the same reference, rollup, formula and limit-part inputs as bound rows. */
export function catalogLimitCheckInputs(
  table: CollectionDataSource,
  sources: readonly CollectionDataSource[],
  rowCap: number,
) {
  sources = sharedDefinitionSources(sources);
  table = sources.find((source) => source.id === table.id) ?? table;
  const prepared = rowsBeforeLimits(table, sources);
  const schema = viewRunSchema(prepared.withRollups.schema);
  const { targets, options } = limitInputsOf(
    prepared.withRollups,
    prepared.sources,
  );
  const snapshot = resolveCollectionSnapshot(prepared.withRollups);
  // Keep full observed sources available to references and rollups, even when only a
  // prefix of their resulting rows is tested for limit issues.
  const window =
    snapshot.data.length > rowCap
      ? snapshot.data.slice(0, rowCap)
      : snapshot.data;
  const parts = withLimitCells(window, schema, targets, options);
  return {
    rows: withComputedCells(parts, schema),
    schema,
    read: limitReaderOf(schema, targets),
  };
}

export function catalogBoundRows(
  ref: CatalogRowBinding,
  given: readonly CollectionDataSource[],
  kind: "items" | "records" = "items",
  limit = COLLECTION_ROW_PROJECTION_WINDOW_LIMIT,
  /** ADR-310 Phase 7 — a page's first row (`[start, limit)` — the rows before it are the earlier pages'). */
  start = 0,
  /**
   * A bound Table's state as its rows read it (the Preview's — its sort entries in order, its
   * search, its column filters): the rows are filtered and ordered by it before `limit` · `start`
   * cut them — 「더 보기」 and a page show the filtered · sorted collection's rows. A view its
   * variable sorts (`query.sort`) keeps its own order, and rows the server answered with the
   * state in the request (`query.served.state` — ADR-315 HC2) are not filtered · sorted again.
   */
  slices?: CatalogRowSlices,
  remoteLevels = false,
): CatalogBoundRows | undefined {
  given = sharedDefinitionSources(given);
  // (ADR-341 Decision 4 — a connection to a field's choices: its rows are those choices.)
  if (ref.options) {
    const source = optionRowsSource(ref, given);
    if (!source) return undefined;
    const { options: _options, ...plain } = ref;
    return catalogBoundRows(
      {
        ...plain,
        fieldMap: {
          ...plain.fieldMap,
          disabled: "data:field:f-option-inactive" as DataFieldId,
        },
      },
      given.map((item) => (item === source.original ? source.table : item)),
      kind,
      limit,
      start,
      slices,
      remoteLevels,
    );
  }
  const dataBinding = catalogBindingValue(ref);
  const found = dataBinding && resolveBoundCollection(dataBinding, given);
  if (!dataBinding || !found) return undefined;
  // (ADR-347 Decision 2 — a stored relation read whose outer key more than one target row holds is
  //  no one row's: an empty list · an empty count, whether the rows are read here or a server
  //  answered the request (a server's list of children by A is the client's to give a parent — the
  //  server-first rule is for values it put on the parent row).)
  if (ref.query?.queries.length) {
    const fields = viewRunSchema(found.schema as never);
    let targets: ReturnType<typeof viewRunReferences> | undefined;
    const references = (id: string) =>
      (targets ??= viewRunReferences(given))(id);
    if (relationListAmbiguous(ref, fields, references)) return [];
    if (
      ref.key !== undefined &&
      relationCountAmbiguous(ref, fields, references)
    )
      return [{ key: ref.key, values: {} }];
  }
  const {
    referenced,
    rolled,
    rollRows,
    withRollups,
    sources: beforeLimits,
  } = rowsBeforeLimits(
    found,
    given,
    resolveFieldRoles(dataBinding, found.schema, found.keyField)?.children,
    ref.query?.now,
  );
  const limitRows = limitRowsReader(withRollups, beforeLimits);
  const limited = tableReadBy(withRollups, limitRows);
  const table = limited ?? withRollups;
  const sources =
    referenced || rolled || limited
      ? given.map((source) => (source === found ? table : source))
      : given;
  const missing = {
    pages: referenced?.read?.missingPages ?? 0,
    targets: referenced?.read?.missingTargets ?? 0,
  };
  // ADR-284 Decision 3 · 6 — the view runs on the collection's whole rows, before the display
  // window below: its result stands in for the collection's rows (every reader after this point —
  // items · records · trees · the "+N more" total — reads the view's rows).
  let view: CatalogViewResultMeta | undefined;
  let collections = sources;
  /** The collection's rows replaced by a view's result (a grouped one with its own fields). */
  const resultRows = (
    rows: readonly unknown[],
    schema?: ViewRunResult["schema"],
  ): readonly CollectionDataSource[] =>
    sources.map((source) =>
      source === table
        ? {
            ...source,
            useMockData: true,
            mockData: rows as never,
            status: "success" as const,
            ...(schema ? { schema: schema as never } : {}),
          }
        : source,
    );
  // (ADR-291 Decision 3 — computed cells exist at the row-reading stage, whatever the view · the
  // server did: a binding with no view and rows the server answered read them too.)
  const schema = viewRunSchema(table.schema);
  const computedRows = (rows: readonly unknown[], query?: CatalogRowQuery) =>
    withComputedCells(rows, schema, {
      ...(query ? { resolve: catalogRowQueryResolve(query) } : {}),
    });
  // (Rows that arrive apart from the collection's — a server's pinned rows · a server group's · a
  //  server's children by parent: the same cells by the same readers — reference · rollup · limit ·
  //  formula — and the same counts. ADR-342 §4.3 · ADR-343 Decision 6 · 8.)
  const arrivedRows = (rows: readonly unknown[]) => {
    const read = referenced?.cells(rows);
    missing.pages += read?.missingPages ?? 0;
    missing.targets += read?.missingTargets ?? 0;
    const withRefs = read?.rows ?? rows;
    const withRolls = rollRows ? rollRows(withRefs) : withRefs;
    return computedRows(limitRows ? limitRows(withRolls) : withRolls);
  };
  if (ref.query?.served) {
    // (The server answered this view: its rows are the result — never filtered again, R1.)
    const source = readDataBindingRows(dataBinding, sources);
    const rows = computedRows(source, ref.query);
    const { complete, total, warnings, depth, mode } = ref.query.served;
    const whole = complete && (total === undefined || total <= rows.length);
    view = {
      matched: rows.length,
      loaded: rows.length,
      complete: whole,
      ...(total !== undefined ? { total } : {}),
      broken: [],
      applied: 0,
      served: true,
      ...(warnings ? { unsent: warnings } : {}),
    };
    if (depth !== undefined && depth < ref.query.queries.length) {
      // (A count of the answered view — 「결과 수 표시」: the server's total, else the loaded rows'
      // count marked as part of the data.)
      const counts = ref.query.queries.slice(depth);
      const known = total !== undefined || whole;
      const result = runBindingView(
        rows,
        table,
        { ...ref.query, queries: counts },
        sources,
      );
      // (「적용 조건 수」 is the answered views' own — read from their conditions, not the rows.)
      const appliedNames = new Set(
        counts.flatMap((query) =>
          (query.aggregates ?? [])
            .filter((aggregate) => aggregate.fn === "applied")
            .map((aggregate) => aggregate.as),
        ),
      );
      const applied = appliedNames.size
        ? runBindingView(
            [],
            table,
            { ...ref.query, queries: ref.query.queries.slice(0, depth) },
            sources,
          ).applied
        : 0;
      const counted = (
        known
          ? result.rows.map((row) =>
              Object.fromEntries(
                Object.keys(row as object).map((key) => [
                  key,
                  total ?? rows.length,
                ]),
              ),
            )
          : partialAggregates(result.rows, counts)
      ).map((row) =>
        appliedNames.size
          ? {
              ...(row as object),
              ...Object.fromEntries(
                [...appliedNames].map((name) => [name, applied]),
              ),
            }
          : row,
      );
      view = { ...view, matched: counted.length, complete: known };
      collections = resultRows(counted, result.schema);
    } else if (mode === "aggregate") {
      // (ADR-291 Decision 6 — the server ran the grouping: its rows are the view's result rows,
      // with the result's fields — the group keys and the aggregates.)
      const last = ref.query.queries.at(-1)!;
      const references = viewRunReferences(sources);
      collections = resultRows(
        withoutRefusedAggregates(rows, last, schema, references),
        viewResultSchema(last, schema, references),
      );
    } else if (rows !== source) {
      collections = resultRows(rows);
    }
  } else if (ref.query) {
    const rows = readDataBindingRows(dataBinding, sources);
    const result = runBindingView(rows, table, ref.query, sources);
    // (ADR-351 Decision 6 — the rows a hierarchy is judged over, as the view read them.)
    if (bindsHierarchy(ref.fieldMap) && result.rows !== rows)
      observedRows.set(result.rows, computedRows(rows, ref.query));
    // (Local rows are the whole data; an API page is part of it until no further page.)
    const complete =
      table.useMockData === true ? true : ref.query.loaded?.complete;
    view = {
      matched: result.rows.length,
      loaded: rows.length,
      ...(complete !== undefined ? { complete } : {}),
      broken: result.broken,
      applied: result.applied,
    };
    // (A grouped view's rows have its own fields: the group fields and the aggregates. Over part
    // of the data its aggregates say so — never a partial count shown as the whole, Decision 6.)
    const grouped = ref.query.queries.some(
      (item) => item.groupBy || item.aggregates,
    );
    collections = resultRows(
      grouped && complete !== true
        ? partialAggregates(result.rows, ref.query.queries)
        : result.rows,
      grouped ? result.schema : undefined,
    );
  } else if ((table.schema ?? []).some((field) => field.formula)) {
    collections = resultRows(
      computedRows(readDataBindingRows(dataBinding, sources)),
    );
  }
  if (view && ref.query?.sort) view = { ...view, sort: ref.query.sort };
  if (ref.only) {
    // (After the view — its memo is one run for every reader — and before the items: a Breadcrumbs
    //  makes its few items, not one per page, and no window cuts its page off.)
    const keyOf = collectionRowKeyOf(table);
    const rows = rowsOfKeys(
      readDataBindingRows(dataBinding, collections),
      ref.only,
      table.keyField,
      keyOf,
    );
    // (ADR-339 — after the keys, on copies: the source rows stay as they are.)
    const cells = ref.cells;
    collections = resultRows(
      cells
        ? rows.map((row) => {
            const record = row as Record<string, unknown>;
            const own = cells[String(keyOf(record))];
            return own ? { ...record, ...own } : row;
          })
        : rows,
    );
  }
  const sort = slices?.sorts;
  const { sorts: _sorts, ...unsorted } = slices ?? {};
  // (ADR-341 Phase 3 — the rows given carry their collection's display plan: a display place reads
  //  a choice's label · a formatted number · a reference's title, a value place the stored value.)
  const display = rowDisplayPlan(found.schema, (id) =>
    given.find((source) => source.id === id),
  );
  let shown = boundRowsOf(
    ref,
    dataBinding,
    collections,
    kind,
    limit,
    start,
    ref.query?.served?.state
      ? // (ADR-315 Phase 5 증분 5g — what of the slices a server answered: its pinned rows around
        //  its page, its groups, its totals row.)
        servedSlicesOf(slices, arrivedRows)
      : ref.query?.sort
        ? unsorted
        : slices?.pins?.rows
          ? {
              ...slices,
              pins: { ...slices.pins, rows: arrivedRows(slices.pins.rows) },
            }
          : slices,
    remoteLevels,
    arrivedRows,
    display ?? found.schema,
  );
  // (The server answered in the Table's sort: the rows say so — their reader does not sort them.)
  if (shown && sort?.length && ref.query?.served?.state)
    Object.assign(shown, { sorted: sort });
  // (A key with no group in a grouped view: that group has no rows — its counts are 0, a user
  // nothing points at has 0 orders.)
  const last = ref.query?.queries.at(-1);
  if (
    ref.key !== undefined &&
    last?.groupBy &&
    shown?.[0] &&
    !Object.keys(shown[0].values).length
  )
    shown = [
      {
        ...shown[0],
        values: Object.fromEntries(
          (last.aggregates ?? [])
            .filter((aggregate) => aggregate.fn === "count")
            .map((aggregate) => [aggregate.as, 0]),
        ),
      },
    ];
  // (ADR-323 — the binding's date-axis roles: each row carries their raw values — a Timeline's
  //  item reads its date · title · status there, resolver `keyRowItem`.)
  const dateAxisKeys =
    shown && kind === "items"
      ? resolveDateAxisRoles(
          dataBinding.fieldMap as Record<string, unknown> | undefined,
          table.schema as readonly { id?: string; key: string }[] | undefined,
        )
      : undefined;
  if (shown && dateAxisKeys) {
    const grouped = ref.query?.queries.some((q) => q.groupBy || q.aggregates);
    // (ADR-341 Decision 5 — a `color` role on a choice field reads the choice's color · grade, as a
    //  Badge variant name: the schedules' bar · event colors are Badge's.)
    const colorField =
      dateAxisKeys.color !== undefined
        ? (resolveField(found.schema, dateAxisKeys.color) ?? undefined)
        : undefined;
    const scheduleColor =
      colorField && fieldOptionsOf(colorField)
        ? (value: unknown) => scheduleColorOf(colorField, value)
        : undefined;
    const resourceKey = dateAxisKeys.resource;
    shown = withDateAxisValues(
      shown,
      dateAxisKeys,
      grouped ? undefined : collectionRowKeyOf(table),
      scheduleColor,
      resourceKey !== undefined && display?.byKey.has(resourceKey)
        ? (source) =>
            rowFieldDisplay(display, resourceKey, source)?.text || undefined
        : undefined,
    );
  }
  // (S2 `disabledKeys` by a data field — 부록 D.3 2단계, 2026-11-23: the rows it marks, over every
  //  row the binding reads, not only the window.)
  const disabledKeys =
    shown && kind === "items"
      ? disabledRowKeys(dataBinding, collections)
      : undefined;
  if (shown && disabledKeys) Object.assign(shown, { disabledKeys });
  // (S2 `isDateUnavailable` from data — 부록 D.3 2단계: the dates its rows name, every row.)
  const unavailableDates =
    shown && kind === "items"
      ? unavailableRowDates(dataBinding, collections)
      : undefined;
  if (shown && unavailableDates) Object.assign(shown, { unavailableDates });
  // (ADR-322 Phase 4 — a Cascader level's table names the field pointing at the level above.)
  const levelParent =
    shown && kind === "items"
      ? levelParentField(dataBinding, collections)
      : undefined;
  if (shown && levelParent) Object.assign(shown, { levelParent });
  if (shown && missing.pages)
    Object.assign(shown, { missingPages: missing.pages });
  if (shown && missing.targets)
    Object.assign(shown, { missingTargets: missing.targets });
  if (shown && display) {
    const mark = (rows: readonly CatalogBoundRow[]) => {
      for (const row of rows) {
        registerRowDisplay(row.values, display);
        if (row.children) mark(row.children);
      }
    };
    mark(shown);
    // (사용자 결정 8 — the stored values outside their choices, every row the binding reads.)
    const read =
      referenced?.read?.rows ?? resolveCollectionSnapshot(found).data;
    const missingOptions = rowMissingOptionsOf(read, display);
    if (missingOptions) Object.assign(shown, { missingOptions });
  }
  // (ADR-343 Phase 5 — the rows given carry the reader of their collection's limits: a Meter ·
  //  ProgressBar bound to a value field reads its floor · ceiling · grade from the row.)
  const limitSchema = viewRunSchema(table.schema);
  if (shown && limitSchema.some((field) => field.limit)) {
    const limitRead = limitReaderOf(
      limitSchema,
      viewRunReferences(sources, withLimitCells),
    );
    const markLimits = (rows: readonly CatalogBoundRow[]) => {
      for (const row of rows) {
        const item = rowSourceItems.get(row.values);
        if (item !== undefined)
          registerRowLimits(row.values, item, limitSchema, limitRead);
        if (row.children) markLimits(row.children);
      }
    };
    markLimits(shown);
  }
  // (ADR-343 Decision 8 — rollup · limit-part values computed here over rows an API filled carry a
  //  「참고」 mark on the running screen: the fields' keys, unless the field turned it off.)
  if (shown && table.useMockData === false) {
    const marked = (
      (table.schema ?? []) as readonly {
        key: string;
        rollup?: unknown;
        limitPart?: unknown;
        referenceMark?: false;
      }[]
    )
      .filter(
        (field) =>
          (field.rollup || field.limitPart) && field.referenceMark !== false,
      )
      .map((field) => field.key);
    if (marked.length) Object.assign(shown, { referenceMarks: marked });
  }
  // (ADR-341 Phase 4 — a schema that declares what an aggregate reads rides with the rows.)
  if (shown && fieldsDeclareAggregateMeaning(found.schema))
    Object.assign(shown, { fields: found.schema });
  return shown && view ? Object.assign(shown, { view }) : shown;
}

/** 사용자 결정 8 — the count once per rows array and plan (a list re-reads them often). */
const missingOptionCounts = new WeakMap<
  readonly unknown[],
  { plan: RowDisplayPlan; count: number }
>();
function rowMissingOptionsOf(
  rows: readonly unknown[],
  plan: RowDisplayPlan,
): number {
  const held = missingOptionCounts.get(rows);
  if (held?.plan === plan) return held.count;
  const count = rowMissingOptions(rows, plan);
  missingOptionCounts.set(rows, { plan, count });
  return count;
}

/** Rows by their own key, per rows array and key field (every Breadcrumbs of a step reads one index). */
const rowIndexes = new WeakMap<
  readonly unknown[],
  { keyField: string | undefined; index: ReadonlyMap<string, unknown> }
>();
/** The rows of these keys, in the keys' order (a key with no row is left out). */
function rowsOfKeys(
  rows: readonly unknown[],
  keys: readonly string[],
  keyField: string | undefined,
  keyOf: ReturnType<typeof collectionRowKeyOf>,
): unknown[] {
  let held = rowIndexes.get(rows);
  if (!held || held.keyField !== keyField) {
    const index = new Map<string, unknown>();
    for (const row of rows) {
      const key =
        row !== null && typeof row === "object"
          ? keyOf(row as Record<string, unknown>)
          : undefined;
      if (key !== undefined && !index.has(String(key)))
        index.set(String(key), row);
    }
    rowIndexes.set(rows, (held = { keyField, index }));
  }
  const { index } = held;
  return keys.flatMap((key) => (index.has(key) ? [index.get(key)] : []));
}

/**
 * ADR-323 — rows with their date-axis role values (`CatalogBoundRow.dateAxis`): new row objects (the
 * delivered ones are not changed), the list's own values (`total` · `loadingState` · `view` …) kept.
 */
function withDateAxisValues(
  rows: CatalogBoundRows,
  keys: DateAxisFieldKeys,
  dataKey?: ReturnType<typeof collectionRowKeyOf>,
  /**
   * ADR-341 Decision 5 — a schedule's color from the `color` role value (a choice → its Badge
   * variant): kept beside the raw role value — Timeline reads that role as a status.
   */
  scheduleColor?: (value: unknown) => unknown,
  /** The `resource` role as a display place shows it — kept beside the stored value. */
  resourceLabel?: (
    source: Readonly<Record<string, unknown>>,
  ) => string | undefined,
): CatalogBoundRows {
  const roles = Object.entries(keys) as [DateAxisRole, string][];
  const withRoles = (row: CatalogBoundRow): CatalogBoundRow => {
    // (The row's own field — its template values put the role names over it.)
    const item = rowSourceItems.get(row.values);
    const source =
      item !== null && typeof item === "object" && !Array.isArray(item)
        ? (item as Record<string, unknown>)
        : row.values;
    const identity =
      dataKey && item && typeof item === "object"
        ? (storeKeyOf(computedRowSource(item)) ?? dataKey(source))
        : undefined;
    const label = resourceLabel?.(source);
    return {
      ...row,
      ...(label !== undefined ? { scheduleResourceLabel: label } : {}),
      ...(identity != null ? { scheduleStoreKey: String(identity) } : {}),
      ...(row.children ? { children: row.children.map(withRoles) } : {}),
      ...(row.scheduleChildren
        ? { scheduleChildren: row.scheduleChildren.map(withRoles) }
        : {}),
      dateAxis: Object.fromEntries(
        roles.map(([role, key]) => [role, source[key]]),
      ),
      ...(scheduleColor && keys.color !== undefined
        ? { scheduleColor: scheduleColor(source[keys.color]) }
        : {}),
    };
  };
  const out = rows.map(withRoles);
  for (const name of Object.keys(rows))
    if (!/^\d+$/.test(name))
      (out as unknown as Record<string, unknown>)[name] = (
        rows as unknown as Record<string, unknown>
      )[name];
  return out as unknown as CatalogBoundRows;
}

/**
 * ADR-322 Phase 4 (사용자 결정 5) — a Cascader level's 「parent level」 field (`fieldMap.levelParent`,
 * a field id) as the row key its values sit under; undefined = none.
 */
function levelParentField(
  dataBinding: DataBindingValue,
  collections: readonly CollectionDataSource[],
): string | undefined {
  const ref = (
    dataBinding.fieldMap as Record<string, string | undefined> | undefined
  )?.levelParent;
  if (typeof ref !== "string" || !ref) return undefined;
  const bound = resolveBoundCollection(dataBinding, collections);
  return (
    (bound?.schema ? resolveField(bound.schema, ref)?.key : undefined) ?? ref
  );
}

/**
 * S2 체크리스트 부록 D.3 2단계 (2026-11-23) — the keys of a bound collection's rows its disabled field
 * marks (the binding's `fieldMap.disabled`, a boolean field — `true` disables the row's item): over
 * every row the binding reads and every child level (`fieldMap.children`), keyed as its items are
 * (`toItemProjectionRow` — `fieldMap.value` → the key field → `id` · `key` · `value` → `row-N`).
 * The resolver adds them to the collection's `disabledKeys`; undefined = no disabled field.
 */
function disabledRowKeys(
  dataBinding: DataBindingValue,
  collections: readonly CollectionDataSource[],
): string[] | undefined {
  const ref = dataBinding.fieldMap?.disabled;
  if (typeof ref !== "string" || !ref) return undefined;
  const bound = resolveBoundCollection(dataBinding, collections);
  const field =
    (bound?.schema ? resolveField(bound.schema, ref)?.key : undefined) ?? ref;
  const roles = resolveFieldRoles(
    dataBinding,
    bound?.schema,
    bound?.keyField,
    bound?.titleField,
  );
  const keys: string[] = [];
  const visit = (rows: readonly unknown[]) =>
    rows.forEach((row, index) => {
      if (row === null || typeof row !== "object") return;
      const values = row as Record<string, unknown>;
      if (values[field] === true)
        keys.push(toItemProjectionRow(row, index, roles).itemKey);
      const children = roles?.children ? values[roles.children] : undefined;
      if (Array.isArray(children)) visit(children);
    });
  visit(readDataBindingRows(dataBinding, collections));
  return keys;
}

/**
 * S2 체크리스트 부록 D.3 2단계 (2026-11-23) — the dates a date component's binding names: each row's
 * 「Unavailable date」 field (`fieldMap.unavailable`, a field id) and, with `unavailableEnd`, the
 * period up to it (an ISO interval `start/end`) — over every row the binding reads (its view's
 * result). Undefined = no such field.
 */
function unavailableRowDates(
  dataBinding: DataBindingValue,
  collections: readonly CollectionDataSource[],
): string[] | undefined {
  const map = dataBinding.fieldMap as
    Record<string, string | undefined> | undefined;
  const ref = map?.[CATALOG_UNAVAILABLE_FIELD];
  if (typeof ref !== "string" || !ref) return undefined;
  const bound = resolveBoundCollection(dataBinding, collections);
  const keyOf = (id: string | undefined) =>
    id
      ? ((bound?.schema ? resolveField(bound.schema, id)?.key : undefined) ??
        id)
      : undefined;
  return catalogUnavailableRowDates(
    readDataBindingRows(dataBinding, collections),
    keyOf(ref)!,
    keyOf(map?.[CATALOG_UNAVAILABLE_END_FIELD]),
  ).map((entry) =>
    typeof entry === "string" ? entry : `${entry.start}/${entry.end}`,
  );
}

/**
 * Aggregates over part of the data (an API collection before its last page) as shown: a count is
 * at least its value (`12+` — a `uniqueCount` too), another aggregate an estimate (`≈ 4.2`) — the
 * rows keep the group fields. A `first` is the data's first row whatever the part (exact), and a
 * list (`unique` · `extent`) is left as it is. Display only: the run's own values are numbers.
 */
const EXACT_ON_PART: ReadonlySet<string> = new Set([
  "applied",
  "first",
  "unique",
  "extent",
]);
function partialAggregates(
  rows: readonly unknown[],
  queries: CatalogRowQuery["queries"],
): unknown[] {
  const marks = new Map<string, string>();
  for (const query of queries)
    for (const aggregate of query.aggregates ?? [])
      // (「적용 조건 수」 reads the conditions, not the rows — whole on any part of the data.)
      if (!EXACT_ON_PART.has(aggregate.fn))
        marks.set(aggregate.as, aggregate.fn);
  return rows.map((row) => {
    if (row === null || typeof row !== "object") return row;
    const out = { ...(row as Record<string, unknown>) };
    for (const [name, fn] of marks) {
      const value = out[name];
      if (value === null || value === undefined) continue;
      out[name] =
        fn === "count" || fn === "uniqueCount" ? `${value}+` : `≈ ${value}`;
    }
    return out;
  });
}

/**
 * The last run per source rows and query (ADR-284 R4 — the memo key is the view definition, the
 * values it read and the source rows; a variable write or a row change is another key).
 */
interface ViewReferenceSnapshot {
  rows: readonly unknown[];
  schema: string;
}
interface CachedViewRun {
  result: ViewRunResult;
  references: ReadonlyMap<string, ViewReferenceSnapshot | undefined>;
}
const viewRuns = new WeakMap<object, Map<string, CachedViewRun>>();

function referenceSnapshot(
  target: ViewRunCollection | undefined,
): ViewReferenceSnapshot | undefined {
  return target
    ? { rows: target.rows, schema: JSON.stringify(target.schema) }
    : undefined;
}

/**
 * ADR-343 Decision 5 — a view whose conditions name relative-date tokens (`@today` …) with the
 * tokens as days, as the filter tree's one resolution does (`catalogFilterItemsResolved`): a token
 * on a date field only. A view with no token is the same object.
 */
function withTokensAsDays(
  view: ViewQuery,
  schema: readonly ViewRunField[],
  today: string,
): ViewQuery {
  const items = catalogFilterItemsResolved(view.where.items, {
    today,
    isDate: (path) => viewFieldOf(path, schema)?.type === "date",
  });
  return items.every((item, at) => item === view.where.items[at])
    ? view
    : { ...view, where: { ...view.where, items } };
}

function runBindingView(
  rows: readonly unknown[],
  table: CollectionDataSource,
  query: CatalogRowQuery,
  sources: readonly CollectionDataSource[],
): ViewRunResult {
  const references = viewRunReferences(sources);
  // (ADR-291 — a formula edit changes the rows' cells without changing the rows; a run before the
  // engine loaded read them as `null` — the load is another key, not that result.)
  const schema = viewRunSchema(table.schema);
  const pending =
    (table.schema ?? []).some(hasFormula) && !formulaRuntimeSync();
  // (ADR-343 Decision 5 — the clock the view reads, at the grain it reads: a day-grained view runs
  //  again when the day turns, an instant-grained one when the reference instant moves.)
  const resolve = catalogRowQueryResolve(query);
  const clock = catalogViewClock(query.queries, resolve, query.now);
  const signature = JSON.stringify([
    query.queries,
    query.values,
    schema,
    pending,
    clock.key,
    table.periods,
  ]);
  let runs = viewRuns.get(rows);
  if (!runs) viewRuns.set(rows, (runs = new Map()));
  const cached = runs.get(signature);
  // Track what the evaluator actually read, including nested and missing targets. Repeating
  // the reference traversal here loses dependencies when the evaluator gains a new path.
  if (
    cached &&
    [...cached.references].every(([id, before]) => {
      const current = referenceSnapshot(references(id));
      return (
        before?.rows === current?.rows && before?.schema === current?.schema
      );
    })
  )
    return cached.result;
  const dependencies = new Map<string, ViewReferenceSnapshot | undefined>();
  const result = runViewQueries(rows, {
    queries: clock.key
      ? query.queries.map((view) => withTokensAsDays(view, schema, clock.today))
      : query.queries,
    schema,
    resolve,
    now: clock.now,
    today: clock.today,
    timeZone: clock.timeZone,
    ...(table.periods?.length ? { periods: table.periods } : {}),
    references: (id) => {
      const target = references(id);
      dependencies.set(id, referenceSnapshot(target));
      return target;
    },
  });
  // (A few views per rows: the oldest goes first.)
  if (runs.size >= 16) runs.delete(runs.keys().next().value!);
  runs.set(signature, { result, references: dependencies });
  return result;
}

/**
 * ADR-325 Decision 8 (사용자 결정 3) — whether a row the user inserted belongs in a list the server
 * answered for a view: the view's conditions (its `where`s, none of its groupings · sorts) judged
 * here by the one evaluator. A row already in the server's answer is never judged (it stays where
 * the server put it until the list loads again).
 */
export function catalogRowMatchesQuery(
  row: unknown,
  ref: CatalogRowBinding,
  sources: readonly CollectionDataSource[],
): boolean {
  const dataBinding = catalogBindingValue(ref);
  const table = dataBinding && resolveBoundCollection(dataBinding, sources);
  if (!table || !ref.query) return true;
  const queries = ref.query.queries
    .filter((query) => !query.groupBy?.length && !query.aggregates?.length)
    .map((query) => ({ ...query, sort: undefined }));
  if (!queries.length) return true;
  const rows = withComputedCells([row], viewRunSchema(table.schema), {
    resolve: catalogRowQueryResolve(ref.query),
  });
  return (
    runBindingView(rows, table, { ...ref.query, queries }, sources).rows
      .length > 0
  );
}

/**
 * ADR-323 — each bound row's source item, by its template values (`rowTemplateValues`): the values
 * put the role names (`ROW_ROLE_VALUES`) over the item's own fields, and a date-axis role reads the
 * field itself (a status field named `value` is not the row's `fieldMap.value` key).
 */
const rowSourceItems = new WeakMap<object, unknown>();
/** The calculated source copy, including runtime-only cell explanations. */
export function catalogRowSource(values: object): unknown {
  return rowSourceItems.get(values);
}
/** A row's template values (`buildCollectionRowTemplateItem`), its source item kept beside them. */
function rowTemplateValues(
  row: Parameters<typeof buildCollectionRowTemplateItem>[0],
): Record<string, unknown> {
  const values = buildCollectionRowTemplateItem(row);
  rowSourceItems.set(values, row.item);
  return values;
}

/** The rows as bound, by their source rows and the roles they are read in (`plainBoundRows`). */
const plainRowsBound = new WeakMap<
  readonly unknown[],
  WeakMap<object, Map<string, ((index: number) => CatalogBoundRow) | null>>
>();
const NO_MEANING = {};
/**
 * A flat list's rows as bound, one by one and once: a row's key and values are its item's alone, so
 * the same source rows give the same rows whatever a Table's search · sort keeps of them. Live
 * (10,000 rows, 2026-12-30) every keystroke of a search built all of them again — 13 ms of CPU
 * before the paint, the filter itself 1. Undefined = two rows share a key: a duplicate's mark
 * depends on the rows shown with it.
 *
 * `meaning` = what the rows are marked with after (their display plan, else their schema): the marks
 * are kept by a row's values (`registerRowDisplay` · `registerRowLimits`) and none is taken off, so
 * rows read under another definition — a field's choices · limit removed — are other rows.
 */
function plainBoundRows(
  sourceRows: readonly unknown[],
  roles: Parameters<typeof toItemProjectionRow>[2],
  meaning: object = NO_MEANING,
): ((index: number) => CatalogBoundRow) | undefined {
  let byMeaning = plainRowsBound.get(sourceRows);
  if (!byMeaning) plainRowsBound.set(sourceRows, (byMeaning = new WeakMap()));
  let held = byMeaning.get(meaning);
  if (!held) byMeaning.set(meaning, (held = new Map()));
  const signature = JSON.stringify(roles ?? null);
  let read = held.get(signature);
  if (read === undefined) {
    const keys = new Set<string>();
    sourceRows.forEach((item, index) =>
      keys.add(getItemKey(item, index, roles)),
    );
    const rows: CatalogBoundRow[] = [];
    read =
      keys.size === sourceRows.length
        ? (index) =>
            (rows[index] ??= ((row) => ({
              key: row.itemKey,
              values: rowTemplateValues(row),
            }))(toItemProjectionRow(sourceRows[index], index, roles)))
        : null;
    held.set(signature, read);
  }
  return read ?? undefined;
}

/** The role names a row's template values carry over its item's own fields (`buildCollectionRowTemplateItem`). */
const ROW_ROLE_VALUES = new Set(["label", "description", "icon", "value"]);
/**
 * ADR-327 — whether a Table reads a Column key as a role's value (`rowValueOf`) rather than the
 * row's own field of that name: such a cell is not a field's — a list reading the collection
 * itself (a Chart) reads another value under the same name.
 */
export const catalogRowKeyIsRoleValue = (key: string): boolean =>
  ROW_ROLE_VALUES.has(key);
/** The source rows last ordered by a sort (`sortedRowOrder`) — a few sorts per rows. */
const sortedOrders = new WeakMap<
  readonly unknown[],
  Map<string, Uint32Array>
>();
/**
 * The source rows' indexes in a Table sort's order — by the value the row's template reads for
 * each entry's field (`CatalogBoundRow.values[key]`), compared by the field's type (the views'
 * sort — `viewSortOrder`). The same rows sorted the same way are the same order (a window move ·
 * another read of the step — sorting 10,000 rows for each); a column's ranks are kept too, so
 * another direction or one more entry compares numbers only.
 */
function sortedRowOrder(
  sourceRows: readonly unknown[],
  sorts: CatalogRowSorts,
  roles: Parameters<typeof toItemProjectionRow>[2],
  schema:
    | readonly {
        id?: string;
        key: string;
        type?: string;
        options?: readonly FieldOption[];
      }[]
    | undefined,
): Uint32Array {
  const byRole = sorts.some((sort) => ROW_ROLE_VALUES.has(sort.key));
  // (The Column key is the field's key — `resolveField`, ADR-152.)
  const fieldsOf = sorts.map((sort) => resolveField(schema, sort.key));
  const types = fieldsOf.map((field) => field?.type);
  // (ADR-341 Decision 4 — a choice field sorts by its choices' order.)
  const orders = fieldsOf.map((field) =>
    fieldOptionSortOf(field as Parameters<typeof fieldOptionSortOf>[0]),
  );
  const signature = JSON.stringify([
    sorts.map((sort) => [sort.key, sort.direction, sort.empty ?? "last"]),
    types,
    orders.map((order) => order?.key ?? null),
    byRole ? (roles ?? null) : 0,
  ]);
  let held = sortedOrders.get(sourceRows);
  if (!held) sortedOrders.set(sourceRows, (held = new Map()));
  let order = held.get(signature);
  if (!order) {
    order = viewSortOrder(
      sourceRows.length,
      sorts.map((sort, entry) => {
        const role = ROW_ROLE_VALUES.has(sort.key);
        return {
          valueAt: (index: number) => {
            const item = sourceRows[index];
            if (role)
              return buildCollectionRowTemplateItem(
                toItemProjectionRow(item, index, roles),
              )[sort.key];
            return item !== null &&
              typeof item === "object" &&
              !Array.isArray(item)
              ? (item as Record<string, unknown>)[sort.key]
              : undefined;
          },
          direction: sort.direction,
          ...(types[entry] !== undefined ? { type: types[entry] } : {}),
          ...(sort.empty ? { empty: sort.empty } : {}),
          ...(orders[entry] ? { order: orders[entry] } : {}),
          // (A role's value depends on the binding's roles: not kept by the key alone.)
          ...(role ? {} : { cache: { rows: sourceRows, name: sort.key } }),
        };
      }),
    );
    if (held.size >= 8) held.delete(held.keys().next().value!);
    held.set(signature, order);
  }
  return order;
}

/** The source rows a Table's search · filters keep, in its sort's order — a few states per rows. */
const keptOrders = new WeakMap<
  readonly unknown[],
  Map<string, Uint32Array | null>
>();
/** A source row's value of a key: the row's own field, or a role's template value. */
function rowValueOf(
  sourceRows: readonly unknown[],
  key: string,
  roles: Parameters<typeof toItemProjectionRow>[2],
): (index: number) => unknown {
  if (ROW_ROLE_VALUES.has(key))
    return (index) =>
      buildCollectionRowTemplateItem(
        toItemProjectionRow(sourceRows[index], index, roles),
      )[key];
  return (index) => {
    const item = sourceRows[index];
    return item !== null && typeof item === "object" && !Array.isArray(item)
      ? (item as Record<string, unknown>)[key]
      : undefined;
  };
}
/**
 * ADR-315 Phase 5 증분 5c — a totals row's values: each aggregate over the kept rows' cells (the
 * evaluator's — `viewAggregateOf`, as a group row's), by Column key.
 */
function catalogRowTotals(
  sourceRows: readonly unknown[],
  kept: ArrayLike<number>,
  aggregates: NonNullable<CatalogRowSlices["totals"]>,
  roles: Parameters<typeof toItemProjectionRow>[2],
  /** ADR-342 — over a hierarchy: the rows one aggregate reads (its scope · the rows that passed). */
  rowsOf?: (
    aggregate: NonNullable<CatalogRowSlices["totals"]>[number],
  ) => ArrayLike<number> | null,
): Record<string, unknown> {
  // (Each Column's cells read off the rows — `rowValueOf`, as the filters' — not a template row
  //  made of every kept row first: 10,000 rows, 2 objects a row on every sort · keystroke.)
  const out: Record<string, unknown> = {};
  for (const aggregate of aggregates) {
    const rows = rowsOf ? rowsOf(aggregate) : kept;
    out[aggregate.key] =
      aggregate.fn && rows
        ? catalogAggregateValue(
            { ...aggregate, fn: aggregate.fn },
            () =>
              Array.from(rows, rowValueOf(sourceRows, aggregate.key, roles)),
            rows.length,
            () =>
              Array.from(
                rows,
                (index) => (sourceRows[index] ?? {}) as Record<string, unknown>,
              ),
          )
        : null;
  }
  return out;
}

/** A server's totals row with the fields' meaning on it (refused · formatted — ADR-341 Phase 4). */
function servedTotalsOf(
  served: Readonly<Record<string, unknown>>,
  aggregates: CatalogRowSlices["totals"],
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...served };
  for (const aggregate of aggregates ?? [])
    if (aggregate.fn && aggregate.key in served)
      out[aggregate.key] = catalogServedAggregateValue(
        { ...aggregate, fn: aggregate.fn },
        served,
      );
  return out;
}

/**
 * ADR-315 Phase 3 — the source rows' indexes a Table's search · column filters keep, in `order`
 * (its sort's — else the rows' own; a fuzzy search without a sort: the best matches first). The
 * tests are the views' comparisons on row numbers (`viewRowsPassing`): the sort's order is made
 * once and a search typed on filters it — never a sort a keystroke. Undefined = no test applies.
 */
function keptRowOrder(
  sourceRows: readonly unknown[],
  order: Uint32Array | undefined,
  slices: CatalogRowSlices,
  roles: Parameters<typeof toItemProjectionRow>[2],
  schema: Parameters<typeof viewRunSchema>[0],
  /** The collections a filter condition's path through a reference reads (ADR-320). */
  references?: NonNullable<ViewRunInput["references"]>,
): Uint32Array | undefined {
  const { search, where } = slices;
  const searchFields = (search?.keys ?? []).map((key) => {
    const field = resolveField(schema, key) as FieldMeaningSource | undefined;
    return { key, field, choices: fieldOptionsOf(field) };
  });
  const byRole = (search?.keys ?? []).some((key) => ROW_ROLE_VALUES.has(key));
  // (ADR-320 — the scope's filter tree reads fields by their data id: the rows' fields as a view
  //  run reads them. A condition's value is the tree's own — a run-time tree holds no reference.)
  const fields = where ? viewRunSchema(schema) : [];
  const read = where ? catalogFilterTreeConditions(where) : [];
  const signature = JSON.stringify([
    search ?? null,
    where ?? null,
    (slices.sorts ?? []).map((sort) => [
      sort.key,
      sort.direction,
      sort.empty ?? "last",
    ]),
    searchFields.map(({ field, choices }) => [field?.type, choices?.options]),
    // (The fields the tree reads, as the rows have them now: a type · a key changing is another run.)
    read.map((condition) =>
      condition.fields.map((path) => {
        const field = viewFieldOf(path, fields, references);
        return field ? [field.key, field.type ?? null] : null;
      }),
    ),
    byRole ? (roles ?? null) : 0,
  ]);
  let held = keptOrders.get(sourceRows);
  if (!held) keptOrders.set(sourceRows, (held = new Map()));
  const before = held.get(signature);
  if (before !== undefined) return before ?? undefined;
  // (ADR-320 Decision 3 — the tree as row tests: what applies is the evaluator's reading. A field
  //  read through a reference reads the target row; any other reads the row's own cell.)
  const filters = where
    ? viewRowTestGroupOf(
        where,
        {
          schema: fields,
          resolve: (value) => ({ value }),
          ...(references ? { references } : {}),
        },
        sourceRows,
        (item) =>
          item.read
            ? (index) => item.read!(sourceRows[index])
            : rowValueOf(sourceRows, item.key, roles),
      )
    : undefined;
  const searchTests: ViewRowTest[] = search
    ? [
        {
          fields: searchFields.map(({ key, field, choices }) => {
            const valueAt = rowValueOf(sourceRows, key, roles);
            // Label edits keep the rows. Never reuse raw column search misses for a display value.
            if (choices)
              return {
                valueAt: (index: number) =>
                  fieldDisplayOf(field, valueAt(index))?.text,
                type: "string",
              };
            return {
              valueAt,
              ...(field?.type !== undefined ? { type: field.type } : {}),
              ...(ROW_ROLE_VALUES.has(key) ? {} : { name: key }),
            };
          }),
          op: "contains" as const,
          value: search.text,
          search: search.match === "fuzzy" ? "fuzzy" : "contains",
        } satisfies ViewRowTest,
      ]
    : [];
  // (A tree of its root's conditions only: the fast path — the tests with the search, a row one
  //  test dropped not compared again. An `or` · a nested group: the group path, then the search.)
  const flat = !filters || filters.items.every((item) => !("items" in item));
  let pass: Uint8Array | undefined;
  let rank: Uint16Array | undefined;
  if (flat) {
    ({ pass, rank } = viewRowsPassing(
      sourceRows.length,
      [...((filters?.items ?? []) as readonly ViewRowTest[]), ...searchTests],
      { rows: sourceRows },
    ));
  } else {
    pass = viewRowsPassingGroup(sourceRows.length, filters!);
    if (searchTests.length) {
      const found = viewRowsPassing(sourceRows.length, searchTests, {
        rows: sourceRows,
      });
      rank = found.rank;
      if (found.pass) {
        if (!pass) pass = found.pass;
        else
          for (let index = 0; index < pass.length; index += 1)
            pass[index]! &= found.pass[index]!;
      }
    }
  }
  let kept: Uint32Array | null = null;
  if (pass) {
    let count = 0;
    for (let index = 0; index < pass.length; index += 1) count += pass[index]!;
    kept = new Uint32Array(count);
    let at = 0;
    if (order) {
      for (let place = 0; place < order.length; place += 1)
        if (pass[order[place]!]) kept[at++] = order[place]!;
    } else {
      for (let index = 0; index < pass.length; index += 1)
        if (pass[index]) kept[at++] = index;
      // (No sort: a fuzzy search's rows by their grade — equal grades in the rows' own order. The
      //  ranking is the Table's own search only — a scope's search keeps a list's order, ADR-327
      //  Decision 10c.)
      if (rank && search?.match === "fuzzy")
        kept.sort((a, b) => rank[a]! - rank[b]! || a - b);
    }
  }
  if (held.size >= 8) held.delete(held.keys().next().value!);
  held.set(signature, kept);
  return kept ?? undefined;
}

/**
 * ADR-315 Phase 5 증분 5d — a tree's rows as one flat list: every row of every level (depth-first,
 * a row before its child rows — a binding's children field; the source rows themselves for a
 * parent ID field), the top rows, each row's child rows and each row's key (a duplicate key's mark
 * by its place in the list — the same under every sort · search · expansion).
 */
interface CatalogRowTreeIndex {
  readonly cycles?: readonly (readonly string[])[];
  readonly cyclic: ReadonlySet<number>;
  readonly items: readonly unknown[];
  readonly roots: readonly number[];
  readonly children: readonly (readonly number[] | undefined)[];
  readonly keys: readonly string[];
}
/** A view's result rows → the rows it read (a hierarchy is judged before a view hides any). */
const observedRows = new WeakMap<readonly unknown[], readonly unknown[]>();
/**
 * The judgment of a hierarchy's observed rows, and which of them `items` are (`sourceRows`, or those
 * in another order). `itemKeyOf`: a row's key when the table declares none.
 */
function judgedRows(
  sourceRows: readonly unknown[],
  roles: NonNullable<Parameters<typeof toItemProjectionRow>[2]>,
  items = sourceRows,
  itemKeyOf = (row: unknown, index: number): unknown =>
    toItemProjectionRow(row, index, roles).itemKey,
): [HierarchyJudgment, number[]] {
  const key = roles.relationKey;
  const judge = (rows: readonly unknown[]) =>
    judgeHierarchy(
      rows,
      roles.parentId!,
      (row, index) =>
        key === undefined
          ? itemKeyOf(row, index)
          : (row as Record<string, unknown> | null)?.[key],
      (row) => !!formulaCellErrors(row)?.[roles.parentId!],
    );
  const observed = observedRows.get(sourceRows);
  if (observed && observed !== sourceRows) {
    const at = new Map(observed.map((row, index) => [row, index]));
    const places = items.map((row) => at.get(row));
    if (places.every((place) => place !== undefined))
      return [judge(observed), places as number[]];
  }
  return [judge(items), items.map((_, index) => index)];
}
const treeIndexes = new WeakMap<
  readonly unknown[],
  Map<string, CatalogRowTreeIndex>
>();
function catalogRowTreeIndex(
  sourceRows: readonly unknown[],
  roles: NonNullable<Parameters<typeof toItemProjectionRow>[2]>,
): CatalogRowTreeIndex {
  const signature = JSON.stringify([
    roles.children ?? null,
    roles.parentId ?? null,
    roles.relationKey ?? null,
    roles.value ?? null,
  ]);
  let held = treeIndexes.get(sourceRows);
  if (!held) treeIndexes.set(sourceRows, (held = new Map()));
  const before = held.get(signature);
  if (before) return before;
  let items: readonly unknown[];
  let roots: number[];
  const children: (number[] | undefined)[] = [];
  const cyclic = new Set<number>();
  let cycles: readonly (readonly string[])[] | undefined;
  if (roles.parentId) {
    // (A parent ID field: the rows judged over every row observed (`observedRows` — before the
    //  binding's view), those shown here linked among themselves: a parent the view hides leaves
    //  its child at the top, a second row of one key it hides still makes that key no one's.)
    items = sourceRows;
    const tree = shownHierarchy(...judgedRows(sourceRows, roles));
    cycles = tree.cycles.length
      ? tree.cycles.map((cycle) => cycle.path)
      : undefined;
    roots = tree.roots;
    tree.children.forEach((list, index) => (children[index] = list));
    for (const index of tree.cyclic) cyclic.add(index);
  } else {
    // (A children field: each row's child rows are an array in it — listed after it.)
    const flat: unknown[] = [];
    const field = roles.children!;
    const visit = (item: unknown): number => {
      const at = flat.length;
      flat.push(item);
      const nested =
        item !== null && typeof item === "object" && !Array.isArray(item)
          ? (item as Record<string, unknown>)[field]
          : undefined;
      if (Array.isArray(nested) && nested.length)
        children[at] = nested.map(visit);
      return at;
    };
    roots = sourceRows.map(visit);
    items = flat;
  }
  const seen = new Set<string>();
  const keys = items.map((item, index) => {
    const key = String(toItemProjectionRow(item, index, roles).itemKey);
    if (!seen.has(key)) {
      seen.add(key);
      return key;
    }
    return `${key}~${index}`;
  });
  const index: CatalogRowTreeIndex = {
    items,
    roots,
    children,
    keys,
    cyclic,
    ...(cycles ? { cycles } : {}),
  };
  if (held.size >= 4) held.delete(held.keys().next().value!);
  held.set(signature, index);
  return index;
}

/**
 * ADR-315 Phase 5 증분 5d — a bound Table's rows as a tree (TanStack's sub rows, breakdown §5.4
 * 「계층 데이터」): every row of every level is read · tested; a row stays when it passes the
 * search · filters or a row under it does (its path to the match stays — TanStack
 * `filterFromLeafRows`); each level's rows stand in the sort's order among themselves; a collapsed
 * row's child rows are not read out (one placeholder child — react-aria counts the row as
 * expandable, as a collapsed group); the window · page count top rows (`paginateExpandedRows:
 * false`); the totals are over every row kept, every level.
 */
function treeBoundRows(
  sourceRows: readonly unknown[],
  roles: NonNullable<Parameters<typeof toItemProjectionRow>[2]>,
  schema: Parameters<typeof viewRunSchema>[0],
  slices: CatalogRowSlices,
  tree: CatalogRowTree,
  limit: number,
  start: number,
  references?: NonNullable<ViewRunInput["references"]>,
  schedule = false,
): CatalogBoundRows {
  if (tree.served)
    return servedTreeBoundRows(
      sourceRows,
      roles,
      tree,
      tree.served,
      limit,
      start,
      slices,
    );
  const { items, roots, children, keys, cyclic, cycles } = catalogRowTreeIndex(
    sourceRows,
    roles,
  );
  const sort = slices.sorts?.length ? slices.sorts : undefined;
  let place: Uint32Array | undefined;
  if (sort) {
    const order = sortedRowOrder(items, sort, roles, schema);
    place = new Uint32Array(items.length);
    order.forEach((index, at) => (place![index] = at));
  }
  const passed =
    slices.search || slices.where
      ? keptRowOrder(items, undefined, slices, roles, schema, references)
      : undefined;
  let kept: Uint8Array | undefined;
  // (ADR-342 사용자 결정 2 — the rows that passed the search · filters themselves: a row kept only
  //  as the path to a match is not one of them — no total · aggregate reads it.)
  let hit: Uint8Array | undefined;
  if (passed) {
    kept = new Uint8Array(items.length);
    hit = new Uint8Array(items.length);
    for (const index of passed) kept[index] = hit[index] = 1;
    // (A row with a kept row under it stays: children after their parent — the parents last.)
    const parents: number[] = [];
    const stack = [...roots];
    while (stack.length) {
      const index = stack.pop()!;
      const under = children[index];
      if (under) {
        parents.push(index);
        stack.push(...under);
      }
    }
    for (let at = parents.length - 1; at >= 0; at -= 1) {
      const index = parents[at]!;
      if (!kept[index] && children[index]!.some((child) => kept![child]))
        kept[index] = 1;
    }
  }
  const siblings = (list: readonly number[]): number[] => {
    const shown = kept ? list.filter((index) => kept![index]) : [...list];
    return place ? shown.sort((a, b) => place![a]! - place![b]!) : shown;
  };
  const expanded = tree.expanded === "all" ? undefined : new Set(tree.expanded);
  // (ADR-342 Decision 1 · 2 — the rows an aggregate reads: its scope of the original hierarchy,
  //  among the rows that passed. One function — `catalogTreeAggregateRows`.)
  const shape = { roots, children };
  const isHit = hit ? (index: number) => hit![index] === 1 : undefined;
  const scoped = new Map<CatalogTreeScope, number[]>();
  const scopeRows = (scope: CatalogTreeScope): number[] => {
    let held = scoped.get(scope);
    if (!held)
      scoped.set(
        scope,
        (held = catalogTreeAggregateRows(shape, items.length, isHit, scope)),
      );
    return held;
  };
  const parentAggregates = tree.parentAggregates;
  const emptyCell = (value: unknown) =>
    value === null || value === undefined || value === "";
  const rowOf = (index: number, depth: number): CatalogBoundRow => {
    const under = children[index] ? siblings(children[index]!) : [];
    const key = keys[index]!;
    const open = under.length > 0 && (!expanded || expanded.has(key));
    const nested = !under.length
      ? undefined
      : open
        ? under.map((child) => rowOf(child, depth + 1))
        : tree.closedChild === false
          ? undefined
          : [
              {
                key: `${key}${CATALOG_GROUP_PLACEHOLDER_SUFFIX}`,
                values: {},
                placeholder: true as const,
              },
            ];
    const values = rowTemplateValues(
      toItemProjectionRow(items[index], index, roles),
    );
    // (ADR-342 Decision 2 — a parent row's empty cell of a Column with an aggregate: that
    //  aggregate of its branch, marked as a reference. The server's value (a filled cell) stays.)
    let reference: string[] | undefined;
    if (parentAggregates && children[index])
      for (const aggregate of parentAggregates) {
        if (!emptyCell(values[aggregate.key])) continue;
        if (cyclic.has(index)) {
          (values as Record<string, unknown>)[aggregate.key] = null;
          continue;
        }
        const rows = catalogTreeAggregateRows(
          shape,
          items.length,
          isHit,
          aggregate.tree,
          index,
        );
        (values as Record<string, unknown>)[aggregate.key] =
          catalogAggregateValue(
            aggregate,
            () => rows.map(rowValueOf(items, aggregate.key, roles)),
            rows.length,
            () =>
              rows.map((row) => (items[row] ?? {}) as Record<string, unknown>),
          );
        (reference ??= []).push(aggregate.key);
      }
    return {
      key,
      values,
      ...(nested ? { children: nested } : {}),
      ...(schedule && !open && under.length
        ? { scheduleChildren: under.map((child) => rowOf(child, depth + 1)) }
        : {}),
      tree: {
        depth,
        expanded: open,
        parent: under.length > 0,
        ...(reference ? { reference } : {}),
      },
    };
  };
  const top = siblings(roots);
  const end = Math.min(top.length, Math.max(0, limit));
  const out: CatalogBoundRow[] = top
    .slice(Math.min(start, end), end)
    .map((index) => rowOf(index, 0));
  const meta: Record<string, unknown> = {
    nested: true,
    ...(cycles ? { treeCycles: cycles } : {}),
  };
  if (start > 0 || top.length > end) meta.total = top.length;
  if (slices.totals) {
    meta.totals = catalogRowTotals(
      items,
      [],
      slices.totals,
      roles,
      (aggregate) =>
        cycles && aggregate.tree && aggregate.tree !== "all"
          ? null
          : scopeRows(aggregate.tree ?? "all"),
    );
  }
  if (sort) meta.sorted = sort;
  return Object.assign(out, meta) as CatalogBoundRows;
}

/**
 * ADR-342 §4.3 — a tree whose child rows a server answers by parent (`childrenOf`): the collection's
 * rows are the top level, each parent's answered children come from `served` by its item key. A
 * row that says it has children and has no answer yet shows one placeholder child (a chevron —
 * react-aria counts the row as expandable); a row with an empty answer is a leaf. No search · sort ·
 * total runs here: what the server answered is what shows (HC7).
 */
function servedTreeBoundRows(
  sourceRows: readonly unknown[],
  roles: NonNullable<Parameters<typeof toItemProjectionRow>[2]>,
  tree: CatalogRowTree,
  served: NonNullable<CatalogRowTree["served"]>,
  limit: number,
  start: number,
  slices: CatalogRowSlices,
): CatalogBoundRows {
  const expanded = tree.expanded === "all" ? undefined : new Set(tree.expanded);
  const flagged = (item: unknown): boolean => {
    const value =
      roles.hasChildren && item !== null && typeof item === "object"
        ? (item as Record<string, unknown>)[roles.hasChildren]
        : undefined;
    return value === true || value === "true" || value === 1;
  };
  const rowOf = (item: unknown, at: number, depth: number): CatalogBoundRow => {
    const projected = toItemProjectionRow(item, at, roles);
    const key = String(projected.itemKey);
    // (The answers are kept by the key a parent value names, not by the item's own.)
    const asked = roles.relationKey
      ? String((item as Record<string, unknown> | null)?.[roles.relationKey])
      : key;
    const answer = served.children.get(asked);
    const issue = served.issues?.get(asked);
    const answered = !!answer?.length;
    const parent = answer ? answered : flagged(item);
    const open = answered && (!expanded || expanded.has(key));
    const nested = !parent
      ? undefined
      : open
        ? answer!.map((child, index) => rowOf(child, index, depth + 1))
        : tree.closedChild === false
          ? undefined
          : [
              {
                key: `${key}${CATALOG_GROUP_PLACEHOLDER_SUFFIX}`,
                values: {},
                placeholder: true as const,
              },
            ];
    return {
      key,
      values: rowTemplateValues(projected),
      ...(nested ? { children: nested } : {}),
      tree: { depth, expanded: open, parent, ...(issue ? { issue } : {}) },
    };
  };
  const end = Math.min(sourceRows.length, Math.max(0, limit));
  const out = sourceRows
    .slice(Math.min(start, end), end)
    .map((item, index) => rowOf(item, Math.min(start, end) + index, 0));
  const meta: Record<string, unknown> = { nested: true };
  if (start > 0 || sourceRows.length > end) meta.total = sourceRows.length;
  // (ADR-342 §4.3 — the totals row is the server's answer over the scope its aggregates read; rows
  //  loaded here are one level at a time and add nothing up. Not answered yet = an empty row.)
  if (slices.totals)
    meta.totals = servedTotalsOf(slices.servedTotals ?? {}, slices.totals);
  return Object.assign(out, meta) as CatalogBoundRows;
}

/**
 * ADR-315 Phase 5 증분 5f — a flat Table's pinned rows (`CatalogRowPins`) out of its rows: the
 * source row numbers of the pinned keys in their pinned order — each key's first row among the
 * rows the search · filters keep (`order` — sorted, kept; none = every row in source order) or,
 * with `keep`, among every row — and the other rows of `order` in theirs. A key with no row (left
 * out, gone) is not shown; the state keeps it (breakdown §4.4).
 */
function catalogPinnedRowOrder(
  sourceRows: readonly unknown[],
  order: ArrayLike<number> | undefined,
  pins: CatalogRowPins,
  roles: Parameters<typeof toItemProjectionRow>[2],
): { top: number[]; bottom: number[]; rest: number[] } {
  const wanted = new Set([...pins.top, ...pins.bottom]);
  const found = new Map<string, number>();
  const look = (index: number) => {
    const key = String(
      toItemProjectionRow(sourceRows[index], index, roles).itemKey,
    );
    if (wanted.has(key) && !found.has(key)) found.set(key, index);
  };
  const pool = pins.keep ? undefined : order;
  const count = pool ? pool.length : sourceRows.length;
  for (let at = 0; at < count && found.size < wanted.size; at += 1)
    look(pool ? pool[at]! : at);
  const at = (keys: readonly string[]) =>
    keys.flatMap((key) => (found.has(key) ? [found.get(key)!] : []));
  const top = at(pins.top);
  const bottom = at(pins.bottom);
  const out = new Set([...top, ...bottom]);
  const rest: number[] = [];
  const length = order ? order.length : sourceRows.length;
  for (let place = 0; place < length; place += 1) {
    const index = order ? order[place]! : place;
    if (!out.has(index)) rest.push(index);
  }
  return { top, bottom, rest };
}
/**
 * ADR-315 Phase 5 증분 5g — the slices that stand on a server's answer to a Table's state: its
 * pinned rows' answer, its groups' answers, its totals row (the rest the request carried).
 */
function servedSlicesOf(
  slices: CatalogRowSlices | undefined,
  arrivedRows: (rows: readonly unknown[]) => readonly unknown[],
): CatalogRowSlices | undefined {
  if (!slices) return undefined;
  const out: { -readonly [K in keyof CatalogRowSlices]: CatalogRowSlices[K] } =
    {};
  if (slices.pins?.rows)
    out.pins = { ...slices.pins, rows: arrivedRows(slices.pins.rows) };
  if (slices.groups?.served) out.groups = slices.groups;
  // (ADR-342 §4.3 — a server's child rows by parent: read as the rows that arrive apart.)
  if (slices.tree?.served)
    out.tree = {
      ...slices.tree,
      served: {
        ...slices.tree.served,
        children: new Map(
          [...slices.tree.served.children].map(([key, rows]) => [
            key,
            arrivedRows(rows),
          ]),
        ),
      },
    };
  if (slices.servedTotals) {
    out.servedTotals = slices.servedTotals;
    if (slices.totals) out.totals = slices.totals;
  }
  return Object.keys(out).length ? out : undefined;
}
/** A row list's meta (its counts · totals · sort — the keys that are no row's place). */
export function catalogRowListMeta(
  rows: readonly unknown[],
): Record<string, unknown> {
  const meta: Record<string, unknown> = {};
  for (const key of Object.keys(rows))
    if (!/^\d+$/.test(key))
      meta[key] = (rows as unknown as Record<string, unknown>)[key];
  return meta;
}

/**
 * `kind: "records"` — a Chart's rows (and a Column facet's): the collection's own records, raw.
 * - ADR-327 Decision 10a (F4) — the slices' `where` · `search` (a filter bar's scope tree) keep
 *   some of them, the same tests as the `"items"` reading (`keptRowOrder`). A sort is not a
 *   Chart's (its roles · budget order its marks), and a fuzzy search's ranking is the Table's
 *   only: the kept rows stay in their source order. Rows a server answered with the state in the
 *   request reach here without those slices (`servedSlicesOf`).
 * - ADR-327 Decision 4 (F7) — each row's key is the collection's default item key as a Table
 *   reads it (the collection's key field → `id` · `key` · `value` → `row-N` by its source row),
 *   the value as it is: rows with the same value share it (no `~N` — that mark depends on which
 *   rows were read). A Chart's own key column (`idKey`) is the Chart's to apply.
 */
function recordRowsOf(
  dataBinding: DataBindingValue,
  collections: readonly CollectionDataSource[],
  slices?: CatalogRowSlices,
  /** A grouped view's result: a row's key from its group values (Decision 4). */
  groupKey?: (values: Record<string, unknown>) => string,
): CatalogBoundRows {
  const source = readDataBindingRows(dataBinding, collections);
  const bound = resolveBoundCollection(dataBinding, collections);
  const roles = resolveFieldRoles(
    {},
    bound?.schema,
    bound?.keyField,
    bound?.titleField,
  );
  const kept =
    slices?.search || slices?.where
      ? keptRowOrder(
          source,
          undefined,
          { search: slices.search, where: slices.where },
          roles,
          bound?.schema,
          viewRunReferences(collections),
        )
      : undefined;
  const record = (index: number): CatalogBoundRow => {
    const item = source[index];
    const values =
      item !== null && typeof item === "object" && !Array.isArray(item)
        ? (item as Record<string, unknown>)
        : {};
    return {
      // (ADR-327 수리 검증 H6 — a group row is its group values, not its place in the answer.)
      key: groupKey ? groupKey(values) : getItemKey(item, index, roles),
      values,
    };
  };
  if (!kept) return source.map((_, index) => record(index));
  // (A copy — the kept order is held for the next reading — in the source order.)
  return Array.from(Uint32Array.from(kept).sort(), record);
}

/**
 * ADR-327 Decision 4 — a grouped view's row key: its group values. The last view that groups in
 * the binding's chain decides (a view after it that only filters · sorts keeps its rows' shape); a
 * group row holds each group value under its group field (a reference path's `team.name` as
 * `teamId.name`).
 * Undefined when the rows are not grouped (수리 검증 2 — the last view only, read by the whole
 * path's field, missed a view after the grouping and a reference path: those were keyed by their
 * place in the answer).
 */
function groupedRowKey(
  ref: DataBindingRef,
  collections: readonly CollectionDataSource[],
  dataBinding: DataBindingValue,
): ((values: Record<string, unknown>) => string) | undefined {
  const queries = (ref as CatalogRowBinding).query?.queries ?? [];
  const grouping = [...queries]
    .reverse()
    .find((query) => query.groupBy || query.aggregates);
  if (!grouping?.groupBy?.length) return undefined;
  const schema = resolveBoundCollection(dataBinding, collections)?.schema;
  // (A result run here: its schema is the grouping's — the group fields in `groupBy` order, then the
  //  aggregates. A server's answer: the collection's own schema — a group field by its id.)
  const aggregates = new Set((grouping.aggregates ?? []).map((a) => a.as));
  const groupFields = (schema ?? []).filter(
    (field) => field.id === undefined || !aggregates.has(field.id),
  );
  const columns = grouping.groupBy.map((path, index) => {
    const id = String(path[0] ?? "").replace(/^data:field:/, "");
    return (
      schema?.find((field) => field.id === id)?.key ??
      groupFields[index]?.key ??
      id
    );
  });
  return (values) =>
    JSON.stringify(columns.map((column) => values[column] ?? null));
}

function boundRowsOf(
  ref: DataBindingRef,
  dataBinding: DataBindingValue,
  collections: readonly CollectionDataSource[],
  kind: "items" | "records",
  limit: number,
  start = 0,
  slices?: CatalogRowSlices,
  remoteLevels = false,
  /** Rows that arrive apart from the collection's, as its own are read (`catalogBoundRows`). */
  arrivedRows: (rows: readonly unknown[]) => readonly unknown[] = (rows) =>
    rows,
  /** What the rows are marked with after (`plainBoundRows`). */
  meaning?: object,
): CatalogBoundRows | undefined {
  // (No entry is no sort.)
  const sort = slices?.sorts?.length ? slices.sorts : undefined;
  const tested = !!slices?.search || !!slices?.where;
  if (kind === "records")
    return recordRowsOf(
      dataBinding,
      collections,
      slices,
      groupedRowKey(ref, collections, dataBinding),
    );
  const seen = new Set<string>();
  // (`useTreeData.getChildren` — the binding's children field: each row carries its child rows.)
  const bound = resolveBoundCollection(dataBinding, collections);
  const roles = resolveFieldRoles(
    dataBinding,
    bound?.schema,
    bound?.keyField,
    bound?.titleField,
  );
  const childrenKey = roles?.children;
  const parentKey = roles?.parentId;
  const collectionRoles = remoteLevels
    ? resolveFieldRoles({}, bound?.schema, bound?.keyField, bound?.titleField)
    : undefined;
  const childRows = (item: unknown): CatalogBoundRow[] | undefined => {
    const children =
      childrenKey && item !== null && typeof item === "object"
        ? (item as Record<string, unknown>)[childrenKey]
        : undefined;
    if (!Array.isArray(children) || !children.length) return undefined;
    return children.map((child, index) => {
      const row = toItemProjectionRow(child, index, roles);
      let key = String(row.itemKey);
      while (seen.has(key)) key = `${key}~${index}`;
      seen.add(key);
      const nested = childRows(child);
      return {
        key,
        ...(key !== row.itemKey ? { itemKey: row.itemKey } : {}),
        values: rowTemplateValues(row),
        ...(nested ? { children: nested } : {}),
      };
    });
  };
  // (ADR-315 Phase 5 증분 5d — a Table whose binding names its rows' child rows reads them as a
  //  tree: every row of every level is searched · sorted · totalled, not just the top ones.)
  if (
    slices?.tree &&
    roles &&
    (childrenKey || parentKey) &&
    ref.key === undefined &&
    !slices.groups?.keys.length
  )
    return treeBoundRows(
      readDataBindingRows(dataBinding, collections),
      roles,
      bound?.schema,
      slices,
      slices.tree,
      limit,
      start,
      viewRunReferences(collections),
      !!ref.fieldMap.start,
    );
  // (A sorted Table: the source rows in the sort's order — the rows `limit` takes are the first of
  //  the sorted collection, not the first rows sorted among themselves.)
  // (ADR-315 Phase 5 — a grouped Table reads every row: its groups · aggregates are over all of
  //  them, and its window · page count group rows.)
  // (ADR-342 Decision 3 — a hierarchy's grouping groups every row of every level: the rows its
  //  tree index unfolds — a parent ID field's rows are not read at all today (F8), a children
  //  field's child rows are left out of the groups and their count.)
  const unfolded =
    slices?.groups?.keys.length &&
    roles &&
    !remoteLevels &&
    (childrenKey || roles.parentId) &&
    ref.key === undefined &&
    !slices.groups.served
      ? catalogRowTreeIndex(
          readDataBindingRows(dataBinding, collections),
          roles,
        )
      : undefined;
  // (ADR-342 §4.3 — a hierarchy's groups a server answers: its group rows are the answer, no
  //  tree index to unfold here.)
  const groups =
    slices?.groups?.keys.length &&
    (!parentKey || unfolded || slices.groups.served) &&
    ref.key === undefined
      ? slices.groups
      : undefined;
  // (ADR-315 Phase 5 증분 5c — a totals row reads every row the slices keep, as a grouping does.)
  // (… or a server's totals row stands in for them: its aggregates' meaning — a unit · a format —
  //  is read here whatever the rows are, `servedTotalsOf`.)
  const totalsOf =
    slices?.totals &&
    (!parentKey || unfolded || slices.servedTotals) &&
    ref.key === undefined
      ? slices.totals
      : undefined;
  // (ADR-315 Phase 5 증분 5f — a flat Table's pinned rows: read out of every row, first · last.)
  const pins =
    slices?.pins &&
    (slices.pins.top.length || slices.pins.bottom.length) &&
    !groups &&
    !childrenKey &&
    !parentKey &&
    ref.key === undefined
      ? slices.pins
      : undefined;
  const sourceRows = unfolded
    ? unfolded.items
    : (sort || tested || groups || totalsOf || pins) &&
        (!parentKey || groups?.served) &&
        ref.key === undefined
      ? readDataBindingRows(dataBinding, collections)
      : undefined;
  const sortOrder =
    sourceRows && sort
      ? sortedRowOrder(sourceRows, sort, roles, bound?.schema)
      : undefined;
  // (The Table's search · filters keep some of the rows: the numbers of those, in that order.)
  const order =
    sourceRows && tested
      ? (keptRowOrder(
          sourceRows,
          sortOrder,
          slices!,
          roles,
          bound?.schema,
          viewRunReferences(collections),
        ) ?? sortOrder)
      : sortOrder;
  // (ADR-315 Phase 5 증분 5g — a server's totals row stands in for the totals over the rows here.)
  const totals = slices?.servedTotals
    ? servedTotalsOf(slices.servedTotals, totalsOf)
    : totalsOf && sourceRows
      ? catalogRowTotals(
          sourceRows,
          order ??
            Array.from({ length: sourceRows.length }, (_, index) => index),
          totalsOf,
          roles,
          unfolded
            ? // (ADR-342 — a grouped hierarchy's totals: each aggregate's scope of the rows kept.)
              (aggregate) => {
                if (
                  unfolded.cycles &&
                  aggregate.tree &&
                  aggregate.tree !== "all"
                )
                  return null;
                const held = order && new Set(order);
                return catalogTreeAggregateRows(
                  unfolded,
                  sourceRows.length,
                  held ? (index) => held.has(index) : undefined,
                  aggregate.tree ?? "all",
                );
              }
            : undefined,
        )
      : undefined;
  // (ADR-315 Phase 5 증분 5g — a server's groups: the rows are its group rows, an open group's
  //  children its answers — `catalogServedGroupBoundRows`.)
  if (groups?.served && sourceRows) {
    const top = catalogServedGroupBoundRows(sourceRows, groups, (items) =>
      arrivedRows(items).map((item, index): CatalogBoundRow => {
        const row = toItemProjectionRow(item, index, roles);
        let key = String(row.itemKey);
        if (seen.has(key)) key = `${key}~${row.rowIndex}`;
        seen.add(key);
        return { key, values: rowTemplateValues(row) };
      }),
    );
    const cut = top.slice(0, Math.max(0, limit));
    const out =
      start > 0
        ? Object.assign(cut.slice(start), { total: top.length })
        : top.length > cut.length
          ? Object.assign(cut, { total: top.length })
          : cut;
    if (totals) Object.assign(out, { totals });
    return out;
  }
  if (groups && sourceRows) {
    const kept =
      order ?? Array.from({ length: sourceRows.length }, (_, index) => index);
    // (Each row's key by the source order — a duplicate key's mark is the same under every sort.
    //  The kept rows marked by their source place, then read in that order — no sort.)
    const byIndex = new Array<CatalogBoundRow | undefined>(sourceRows.length);
    const rootSet = unfolded ? new Set(unfolded.roots) : undefined;
    const isKept = new Uint8Array(sourceRows.length);
    for (let at = 0; at < kept.length; at += 1) isKept[kept[at]!] = 1;
    for (let index = 0; index < sourceRows.length; index += 1) {
      if (!isKept[index]) continue;
      const row = toItemProjectionRow(sourceRows[index], index, roles);
      let key = String(row.itemKey);
      if (seen.has(key)) key = `${key}~${row.rowIndex}`;
      seen.add(key);
      // (ADR-315 Phase 5 증분 5d — under a grouping the rows' own child rows are not shown: a
      //  group's rows are its leaves, breakdown §5.4.)
      byIndex[index] = {
        key,
        values: rowTemplateValues(row),
        // (ADR-342 Decision 3 — its place in the original hierarchy: a group's aggregates read it.)
        ...(unfolded
          ? {
              treePlace: {
                top: rootSet!.has(index),
                leaf: !unfolded.children[index],
                ...(unfolded.cyclic.has(index)
                  ? { cyclic: true as const }
                  : {}),
              },
            }
          : {}),
      };
    }
    const top = catalogGroupBoundRows(
      Array.from(kept, (index) => byIndex[index]!),
      groups,
      !!ref.fieldMap.start,
    );
    const cut = top.slice(0, Math.max(0, limit));
    const out =
      start > 0
        ? Object.assign(cut.slice(start), { total: top.length })
        : top.length > cut.length
          ? Object.assign(cut, { total: top.length })
          : cut;
    if (totals) Object.assign(out, { totals });
    if (unfolded?.cycles) Object.assign(out, { treeCycles: unfolded.cycles });
    return sort && sortOrder ? Object.assign(out, { sorted: sort }) : out;
  }
  // (ADR-315 Phase 5 증분 5f — the pinned rows out of the others: the rest is cut — a page · the
  //  window · 「더 보기」 count it — and the pinned rows stand before · after it.)
  // (ADR-315 Phase 5 증분 5g — a server's pinned rows: out of its answer to their request; the
  //  rows are its page, which left them out.)
  const pinSource = pins?.rows ?? sourceRows;
  const pinned =
    pins && pinSource
      ? catalogPinnedRowOrder(
          pinSource,
          pins.rows ? undefined : order,
          pins,
          roles,
        )
      : undefined;
  const rest = pinned && !pins?.rows ? pinned.rest : order;
  // (ADR-326 §4.7 — a Cascader's sample: its start keys' rows stay past the window; a level's own
  //  table is read whole.)
  const keep =
    slices?.keepKeys?.length && ref.key === undefined && !sourceRows
      ? new Set(slices.keepKeys)
      : undefined;
  const whole = slices?.whole === true && ref.key === undefined;
  const keeps = (row: CatalogBoundRow): boolean =>
    !!keep && (keep.has(row.itemKey ?? row.key) || !!row.children?.some(keeps));
  const windowed = (all: CatalogBoundRow[]): CatalogBoundRow[] =>
    whole
      ? all
      : keep
        ? all.filter((row, index) => index < limit || keeps(row))
        : all;
  const taken = rest ? Math.min(Math.max(0, limit), rest.length) : 0;
  const flatRows =
    !childrenKey &&
    !parentKey &&
    !pins &&
    !keep &&
    !whole &&
    !remoteLevels &&
    ref.key === undefined
      ? (sourceRows ?? readDataBindingRows(dataBinding, collections))
      : undefined;
  const plain = flatRows && plainBoundRows(flatRows, roles, meaning);
  const projected = plain
    ? []
    : sourceRows && rest
      ? Array.from({ length: taken }, (_, place) =>
          toItemProjectionRow(sourceRows[rest[place]!], rest[place]!, roles),
        )
      : getFlatProjectionRows(
          { dataBinding, collections },
          parentKey || ref.key !== undefined || keep || whole
            ? Number.MAX_SAFE_INTEGER
            : limit,
        );
  const boundRow = (
    row: (typeof projected)[number],
    children?: CatalogBoundRow[],
  ): CatalogBoundRow => {
    const itemKey = remoteLevels
      ? getItemKey(row.item, row.rowIndex, roles)
      : row.itemKey;
    let key = row.itemKey;
    while (seen.has(key)) key = `${key}~${row.rowIndex}`;
    seen.add(key);
    return {
      key,
      ...(key !== itemKey ? { itemKey } : {}),
      ...(remoteLevels ? { levelKey: row.itemKey } : {}),
      values: rowTemplateValues(row),
      ...(children ? { children } : {}),
    };
  };
  // (The pinned rows take their keys first — a duplicate key's mark goes to another row.)
  const pinnedOf = (indices: readonly number[], side: "top" | "bottom") =>
    indices.map((index): CatalogBoundRow => ({
      ...boundRow(toItemProjectionRow(pinSource![index], index, roles)),
      pinned: side,
    }));
  const top = pinned ? pinnedOf(pinned.top, "top") : [];
  const bottom = pinned ? pinnedOf(pinned.bottom, "bottom") : [];
  const flatRoots = parentKey
    ? parentRowsToTree(
        remoteLevels
          ? projected.map((row) => ({
              ...row,
              itemKey: getItemKey(row.item, row.rowIndex, collectionRoles),
            }))
          : projected,
        parentKey,
        roles?.relationKey,
        // (ADR-351 Decision 6 — judged before the view hid any, as a Table's tree is.)
        judgedRows(
          sourceRows ?? readDataBindingRows(dataBinding, collections),
          roles!,
          projected.map((row) => row.item),
          remoteLevels
            ? (row, index) => getItemKey(row, index, collectionRoles)
            : undefined,
        ),
      )
    : undefined;
  const rows: CatalogBoundRow[] = plain
    ? Array.from(
        {
          length: rest ? taken : Math.min(Math.max(0, limit), flatRows!.length),
        },
        (_, place) => plain(rest ? rest[place]! : place),
      )
    : flatRoots
      ? keep || whole
        ? windowed(
            flatRoots.map(function visit(node): CatalogBoundRow {
              const row = boundRow(node.row);
              const children = node.children.map(visit);
              return children.length ? { ...row, children } : row;
            }),
          )
        : flatRoots
            .slice(0, ref.key === undefined ? limit : undefined)
            .map(function visit(node): CatalogBoundRow {
              const row = boundRow(node.row);
              const children = node.children.map(visit);
              return children.length ? { ...row, children } : row;
            })
      : sourceRows && rest && taken === rest.length
        ? // (Every row is shown: a duplicate key's index mark goes by the source order — the same
          //  row keeps the same key under every sort.)
          //  The rows placed by their source place, then bound in that order — no sort.
          (() => {
            const at = new Array<(typeof projected)[number] | undefined>(
              sourceRows.length,
            );
            for (const row of projected) at[row.rowIndex] = row;
            const bound = new Array<CatalogBoundRow>(sourceRows.length);
            for (let index = 0; index < at.length; index += 1) {
              const row = at[index];
              if (row) bound[index] = boundRow(row, childRows(row.item));
            }
            return projected.map((row) => bound[row.rowIndex]!);
          })()
        : windowed(projected.map((row) => boundRow(row, childRows(row.item))));
  /** (The rows a sort ordered say so — their reader does not sort them again. A totals row's.) */
  const marked = (out: CatalogBoundRows): CatalogBoundRows => {
    if (totals) Object.assign(out, { totals });
    // (ADR-315 Phase 5 증분 5d — a Table reads them again as a tree: `CatalogRowSlices.tree`.)
    if (childrenKey || parentKey) Object.assign(out, { nested: true });
    if (sort && sortOrder) Object.assign(out, { sorted: sort });
    // (ADR-315 Phase 5 증분 5g — a server's answer with more rows than the keys pinned is not
    //  their request's: said, never passed quietly — §4.3.3.)
    if (
      pins?.rows &&
      pins.rows.length > new Set([...pins.top, ...pins.bottom]).size
    )
      Object.assign(out, { pinMismatch: true });
    // (ADR-315 Phase 5 증분 5f — the pinned rows around the rows cut; the counts are the rest's.)
    return top.length || bottom.length
      ? Object.assign([...top, ...out, ...bottom], catalogRowListMeta(out))
      : out;
  };
  if (ref.key !== undefined) {
    const item = rows.find((row) => row.key === ref.key);
    return [item ?? { key: ref.key, values: {} }];
  }
  // At the window limit the collection may hold more: its count is the sample's "+N more".
  const all = () =>
    rows.length < limit
      ? rows.length
      : (flatRoots?.length ??
        rest?.length ??
        readDataBindingRows(dataBinding, collections).length);
  // (A page: its rows, with the collection's count — the Pagination's page count.)
  if (start > 0)
    return marked(Object.assign(rows.slice(start), { total: all() }));
  if (rows.length < limit) return marked(rows);
  const total = all();
  return marked(total > rows.length ? Object.assign(rows, { total }) : rows);
}
