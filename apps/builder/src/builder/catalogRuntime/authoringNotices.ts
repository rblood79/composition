/**
 * ADR-327 Phase 6 — what the Builder's panels say of a Chart · a Table before a run.
 *
 * The run screen already says these (a Chart's `data-chart-notice`, scene `diagnostics`), or shows
 * them only as a search that does not filter the other lists. The author sees them where the cause
 * is edited: the Chart's Collection section (its key Column · its rows' end) and the Table's State
 * section (its search). Pure readings of the document and the Canvas records — no document write.
 *
 * - key (breakdown §4.1): rows that share a key are selected together (`rows.duplicateKey`), a
 *   source without a key Column has only row numbers, and a Table of the same collection keyed by
 *   another Column does not share `selectedKeys` with the Chart.
 * - rows (Decision 9 · 사용자 결정 2): an endpoint that declares neither its total nor its pages may
 *   answer a part — the run screen's 「May show part of the data」; past the cap the Chart is refused.
 * - search (Decision 10b): a scoped Table's search goes to its scope only when every searchable
 *   Column is a field of the rows — `scopeSearchFields.ts`, the session's own rule.
 */
import {
  chartRowKeyDiagnostics,
  chartSelectSpec,
  chartSelecting,
  resolveChartRoleDefaults,
  resolveFieldRef,
  type ChartProps,
  type ChartRow,
} from "@composition/rendering";
import { FILTER_BAR_ORIGIN_ID } from "../../../../../packages/shared/src/catalog/document/filterBarOrigins";
import type {
  DataBindingRef,
  NodeId,
  ProjectEntry,
} from "../../../../../packages/shared/src/catalog/document/types";
import {
  catalogEndpointDeclaresPages,
  catalogEndpointDeclaresTotal,
} from "../../../../../packages/shared/src/catalog/runtime/endpointEnd";
import { catalogScopeSearchBlockers } from "../../../../../packages/shared/src/catalog/runtime/scopeSearchFields";
import { catalogTableColumnRoles } from "../../../../../packages/shared/src/catalog/runtime/tableColumnRoles";
import {
  resolveFieldRoles,
  resolveTableColumnKey,
} from "../../../../../packages/shared/src/collections/resolveCollectionItems";
import { VIEW_LOCAL_LOAD_CAP } from "../../../../../packages/shared/src/collections/view/loadCap";
import { chartBindingColumns } from "./chartRoleReconcile";
import { catalogTableSearchRules } from "./viewAuthoring";
import type { CatalogWorkspace } from "./workspace";

/** The Canvas records and the document (a workspace — or a session's root and graph in tests). */
interface Reading {
  root: Pick<CatalogWorkspace["root"], "domInputs">;
  runtime: { graph: CatalogWorkspace["runtime"]["graph"] };
  /** A node's records, its page filled first (ADR-307 — `workspace.recordsOfNode`). */
  recordsOfNode(id: string): readonly string[];
}

export type ChartKeyNotice = "duplicate" | "none" | "differs";
export type ChartRowsNotice = "refused" | "incomplete";
export interface ChartAuthoringNotices {
  key: ChartKeyNotice[];
  /** The key Column the Chart reads (`differs` names it beside the Table's). */
  keyColumn?: string;
  /** A Table of the same collection keyed by another Column. */
  tableKeyColumn?: string;
  rows?: ChartRowsNotice;
}

const DEFAULT_KEY_COLUMNS = ["id", "key", "value"] as const;
const NO_NOTICES: ChartAuthoringNotices = { key: [] };

/** The collection's key Column as a list of it reads it: `fieldMap.value` → the key field. */
function sourceKeyColumn(
  reading: Reading,
  binding: DataBindingRef,
): string | undefined {
  const collection = reading.runtime.graph.getEntry(
    binding.collectionId as never,
  );
  if (collection?.kind !== "collection") return undefined;
  return resolveFieldRoles(
    { fieldMap: binding.fieldMap },
    collection.schema,
    collection.keyField,
  )?.value;
}

/** A row's key Column when none is named: the first of `id` · `key` · `value` the rows have. */
const fallbackKeyColumn = (rows: readonly ChartRow[]): string | undefined =>
  DEFAULT_KEY_COLUMNS.find((column) =>
    rows.some((row) => row[column] !== undefined && row[column] !== null),
  );

function bindingOf(
  reading: Reading,
  recordId: string,
): { nodeId: string; binding: DataBindingRef } | undefined {
  const record = reading.root.domInputs.get(recordId);
  const node =
    record && reading.runtime.graph.getEntry(record.sourceId as never);
  return node?.kind === "node" && node.binding
    ? { nodeId: node.id, binding: node.binding }
    : undefined;
}

/** A key value as the row policy reads one (`chartRowKeys`): a text that is not empty · a number. */
const hasKeyValue = (value: unknown): boolean =>
  (typeof value === "string" && value.length > 0) || typeof value === "number";

/** The Chart record's notices (`recordId` — the Canvas record: its props hold the rows it draws). */
export function chartAuthoringNotices(
  reading: Reading,
  recordId: string,
): ChartAuthoringNotices {
  const record = reading.root.domInputs.get(recordId);
  if (record?.ruleId !== "Chart") return NO_NOTICES;
  const props = record.props as unknown as ChartProps;
  // (The rows the record draws — the resolver's `data` beside the Chart's own props.)
  const data = record.props.data;
  const rows = (Array.isArray(data) ? data : []) as unknown as ChartRow[];
  const bound = bindingOf(reading, recordId);
  const out: ChartAuthoringNotices = { key: [] };
  const rowsNotice = bound
    ? chartRowsNotice(reading, bound.binding, rows.length)
    : undefined;
  if (rowsNotice) out.rows = rowsNotice;
  if (!chartSelecting(props) || !rows.length) return out;
  if (chartSelectSpec(resolveChartRoleDefaults(props, rows)).kind !== "row")
    return out;
  const own =
    typeof props.idKey === "string" && props.idKey !== ""
      ? resolveFieldRef(props.idKey)
      : null;
  const source = bound ? sourceKeyColumn(reading, bound.binding) : undefined;
  const column = own ?? source ?? fallbackKeyColumn(rows);
  // (Two readings, each its own: where the keys come from · whether they repeat. The source, not
  //  the key's text — a real `id` of "row-1" is a key Column, and the run's `rows.duplicateKey`
  //  says the same. `chartRowKeys`' order: the Chart's Column → the key the resolver delivered
  //  (`dataKeys` — a grouped view's group key, the source's key Column; a row number when the
  //  source has none) → a default Column.)
  const delivered = Array.isArray(props.dataKeys) ? props.dataKeys : [];
  const sourceColumns = [source, ...DEFAULT_KEY_COLUMNS].filter(
    (name): name is string => !!name,
  );
  const lacksKey = (row: ChartRow, index: number): boolean => {
    if (own && hasKeyValue(row[own])) return false;
    const given = delivered[index];
    if (given !== undefined && given !== `row-${index + 1}`) return false;
    return !sourceColumns.some((name) => hasKeyValue(row[name]));
  };
  if (rows.some(lacksKey)) out.key.push("none");
  if (chartRowKeyDiagnostics(props, rows).length) out.key.push("duplicate");
  if (bound && column) {
    const graph = reading.runtime.graph;
    for (const id of graph.bindingsOf(bound.binding.collectionId)) {
      if (id === bound.nodeId) continue;
      const table = graph.getEntry(id as never);
      const drawn = reading.recordsOfNode(id)[0];
      if (
        table?.kind !== "node" ||
        !table.binding ||
        reading.root.domInputs.get(drawn ?? "")?.ruleId !== "Table"
      )
        continue;
      const other =
        sourceKeyColumn(reading, table.binding) ?? fallbackKeyColumn(rows);
      if (other && other !== column) {
        out.key.push("differs");
        out.keyColumn = column;
        out.tableKeyColumn = other;
        break;
      }
    }
  }
  return out;
}

/** What a Chart's rows of the binding may be short of at run time (Decision 9). */
function chartRowsNotice(
  reading: Reading,
  binding: DataBindingRef,
  rowCount: number,
): ChartRowsNotice | undefined {
  const graph = reading.runtime.graph;
  const collection = graph.getEntry(binding.collectionId as never);
  // (The author's own rows are never short · never refused — the run reads them whole, no cap;
  //  the same for a collection no endpoint fills.)
  if (collection?.kind !== "collection" || collection.useMockData)
    return undefined;
  const project = graph.getEntry(graph.projectId) as ProjectEntry | undefined;
  for (const id of project?.endpointIds ?? []) {
    const endpoint = graph.getEntry(id as never);
    if (
      endpoint?.kind !== "endpoint" ||
      endpoint.targetCollectionId !== collection.id
    )
      continue;
    // (The session's `chartRowsNotice`: only a collection an endpoint fills is capped.)
    if (rowCount > VIEW_LOCAL_LOAD_CAP) return "refused";
    return catalogEndpointDeclaresTotal(endpoint) ||
      catalogEndpointDeclaresPages(endpoint)
      ? undefined
      : "incomplete";
  }
  return undefined;
}

/**
 * The searchable Column keys that keep a scoped Table's search its own (empty = it goes to the
 * scope, or the Table is in no scope · unbound · not searched · has no searchable Column).
 */
export function tableScopeSearchBlockers(
  reading: Reading,
  recordId: string,
): string[] {
  const { root } = reading;
  const graph = reading.runtime.graph;
  const table = root.domInputs.get(recordId);
  const bound = bindingOf(reading, recordId);
  if (table?.ruleId !== "Table" || !bound) return [];
  const scoped = [...graph.instancesOf(FILTER_BAR_ORIGIN_ID)].some((id) => {
    const bar = graph.getEntry(id as NodeId);
    return (
      bar?.kind === "node" &&
      (bar.filtersOf ?? []).includes(bound.nodeId as NodeId)
    );
  });
  if (!scoped) return [];
  // (A Table nothing searches has no search to speak of: a search control's rule · an authored text.)
  const searched =
    catalogTableSearchRules(graph, bound.nodeId as NodeId).length > 0 ||
    (typeof table.props.searchText === "string" &&
      table.props.searchText !== "");
  if (!searched) return [];
  const header = table.children
    .map((id) => root.domInputs.get(id))
    .find((record) => record?.ruleId === "TableHeader");
  const columns = (header?.children ?? [])
    .map((id) => root.domInputs.get(id))
    .filter(
      (record): record is NonNullable<typeof record> =>
        record?.ruleId === "Column",
    );
  const roles = catalogTableColumnRoles(columns, (id) => {
    const box = root.domInputs.get(id);
    return box?.ruleId === "Checkbox" && box.props.slot === "selection";
  });
  // (The session's `tableColumns`: the key's index is the Column's place among all of them.)
  const keys = columns.flatMap((column, index) =>
    roles[index]!.selection || column.props.allowsSearching === false
      ? []
      : [resolveTableColumnKey(column.props, index)],
  );
  return catalogScopeSearchBlockers(
    keys,
    chartBindingColumns(graph, bound.binding) ?? [],
  );
}
