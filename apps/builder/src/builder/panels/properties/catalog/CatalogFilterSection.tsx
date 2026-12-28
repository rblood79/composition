import { bindsHierarchy } from "../../../../../../../packages/shared/src/collections/hierarchy";
import { relatedCollectionsOf } from "../../../../../../../packages/shared/src/collections/relatedCollections";
import { referenceCellFields } from "../../../../../../../packages/shared/src/collections/referenceCells";
import { viewRunReferences } from "../../../../../../../packages/shared/src/collections/view/evaluate";
import { ActionButton } from "../../../components/ui/ActionButton";
/**
 * ADR-284 Phase 3 — the filter entry of the Design panel's Property tab (Decision 7 — 기능 이름
 * 하나 = 동작 하나): a bound list's 「검색 · 필터」 at the end of its Collection section — its
 * connections (field · comparison · the control and variable that feed it) and 「검색 추가」 (field
 * → control → the control, variable, rule and condition in one step). The control is a new one or
 * one placed on the page (「기존 · RadioGroup」 — the planner's `control: { nodeId }`).
 *
 * 사용자 결정 2026-11-12 (Decision 7 「진입점 양쪽」 → 목록 한쪽): the filter is the bound list's —
 * a filter control (SearchField · Select · …) has no 「목록 거르기」 section of its own.
 *
 * A connection opens on its detail — comparison · the value that skips it · the variable — the
 * confirmation the action shows right after it ran (role `status`), and 「고치기」 · 「또는 조건
 * 추가」 · 「연결 해제」. The first screen speaks the author's words (검색 · 필드 · 컨트롤); the
 * parts (변수 · 규칙 · 조건) are the detail's.
 */
import { CatalogListFilterBarRow } from "./CatalogListFilterBarRow";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { useCatalogRevision } from "../../../catalogRuntime/react";
import { Button } from "react-aria-components/Button";
import { useI18n } from "@/i18n";
import type {
  EntryId,
  NodeId,
  ViewComparison,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import {
  VIEW_COMPARISONS_BY_KIND,
  viewFieldKind,
} from "../../../../../../../packages/shared/src/collections/view/comparison";
import { definitionTypeName } from "../../../../../../../packages/shared/src/catalog/commands/context";
import { useCatalogWorkspace } from "../../../catalogRuntime/react.runtime";
import {
  catalogNodePage,
  catalogVisibleVariableEntries,
} from "../../../catalogRuntime/stateVariables";
import { catalogViewValueSources } from "../../../catalogRuntime/viewValueSources";
import { formatRuleValueRef } from "../../../../../../../packages/shared/src/interactions/valueRef";
import {
  CATALOG_FILTER_CONTROLS,
  catalogFilterControl,
  catalogFilterControlsOnPage,
  catalogEditFilterCondition,
  catalogFieldPath,
  catalogStaticConditionCommand,
  catalogFieldValues,
  catalogFilterCommand,
  catalogFilterConnections,
  catalogFilterKindOfType,
  catalogFilterTargets,
  catalogGroupColumnsCommand,
  catalogGroupListCommand,
  catalogOrFilterCondition,
  catalogReferenceCountCommand,
  catalogReferenceValueCommand,
  catalogResultCountCommand,
  catalogPeriodConditionCommand,
  catalogPeriodConditions,
  catalogRemoveFilterCondition,
  catalogRemoveTableSearchCommand,
  catalogTableSearchCommand,
  catalogTableSearchRules,
  catalogDefaultFilterKind,
  catalogJoinSharedView,
  catalogShareView,
  catalogSharedViewOf,
  catalogSortFollowCommand,
  catalogSplitSharedView,
  catalogUnreadFilterVariables,
  catalogViewFields,
  type CatalogFilterConnection,
  type CatalogFilterControlKind,
  type CatalogFilterField,
} from "../../../catalogRuntime/viewAuthoring";
import { PropertyInput } from "../../../components/property/PropertyInput";
import { PropertyRowMenu } from "../../../components/property/PropertyRowMenu";
import { PropertySelect } from "../../../components/property/PropertySelect";
import { PropertyCheckbox } from "../../../components/property/PropertyCheckbox";
import { PropertySwitch } from "../../../components/property/PropertySwitch";
import { catalogTableSliceServable } from "../../../../../../../packages/shared/src/catalog/runtime/tableStateQuery";
import { useCollections, useDataStore } from "../../../stores/data";
import { catalogBindingViews } from "../../../../../../../packages/shared/src/catalog/runtime/viewQuery";
import { explainViewRow } from "../../../../../../../packages/shared/src/collections/view/evaluate";
import {
  schemaHasFormula,
  useFormulaEngine,
} from "../../../catalogRuntime/formulaEngine";
import { useViewSerializer } from "./viewSerializer";
import { useCatalogCommandRunner } from "../../../catalogRuntime/commandRunner";
import {
  catalogRemoveTableColumnChoosersCommand,
  catalogTableColumnChooserCommand,
  catalogTableColumnChoosers,
} from "../../../catalogRuntime/tableColumnChooser";
import {
  catalogTableTotalsCommand,
  catalogTableTotalsOn,
} from "../../../catalogRuntime/tableTotals";
import { tableColumnDisplay } from "../../../../../../../packages/shared/src/catalog/commands";
import { catalogColumnDisplayCommand } from "../../../catalogRuntime/tableCellDisplay";
import {
  catalogColumnEditableCommand,
  catalogColumnEditableOn,
  catalogColumnEditorOf,
} from "../../../catalogRuntime/tableEditableCell";
import {
  catalogTableDetailCommand,
  catalogTableDetailOn,
} from "../../../catalogRuntime/tableDetail";
import type { DataTable } from "../../../../types/builder/data.types";
import "./CatalogFilterSection.css";

/** ADR-284 Phase 6 — 「고정 값으로」: a condition with no control (a literal value). */
const STATIC = "static";
/** A control placed on the page (`existing:<kind>@<nodeId>`) — it feeds the list as it is. */
type ExistingKind = `existing:${string}`;
type AddKind = CatalogFilterControlKind | typeof STATIC | ExistingKind;
const existingKind = (kind: CatalogFilterControlKind, nodeId: NodeId) =>
  `existing:${kind}@${nodeId}` as ExistingKind;
function parseExisting(
  kind: AddKind,
): { kind: CatalogFilterControlKind; nodeId: NodeId } | undefined {
  if (!kind.startsWith("existing:")) return undefined;
  const rest = kind.slice("existing:".length);
  const at = rest.indexOf("@");
  return {
    kind: rest.slice(0, at) as CatalogFilterControlKind,
    nodeId: rest.slice(at + 1) as NodeId,
  };
}
/** 「검색 추가」 's controls — every one it can place (from the interaction registry), then 「고정 값」. */
const KINDS: readonly AddKind[] = [
  ...CATALOG_FILTER_CONTROLS.filter((control) => control.insertable).map(
    (control) => control.id,
  ),
  STATIC,
];

/** A control choice's label: its type and the value it writes (「Slider · 숫자」). */
function kindLabel(t: ReturnType<typeof useI18n>["t"], kind: AddKind): string {
  const control = kind === STATIC ? undefined : catalogFilterControl(kind);
  return control
    ? `${control.type} · ${t(`dataView.shape_${control.shape}`)}`
    : t("dataView.kind_static");
}

/** The graph's revision as React state (every committed step re-reads the connections). */
function useGraphRevision() {
  return useCatalogRevision(useCatalogWorkspace());
}

/** A bound node's collection (the data store's table). */
function useBoundTable(nodeId: NodeId | undefined): DataTable | undefined {
  const workspace = useCatalogWorkspace();
  const collections = useCollections();
  const revision = useGraphRevision();
  return useMemo(() => {
    void revision;
    if (!nodeId) return undefined;
    const node = workspace.runtime.graph.getEntry(nodeId);
    const binding = node?.kind === "node" ? node.binding : undefined;
    const id = binding?.collectionId.replace(/^data:collection:/, "");
    return collections.find((table) => table.id === id);
  }, [collections, nodeId, revision, workspace]);
}

/**
 * ADR-315 Phase 2 — a bound Table with 「Multi-column sort」 on whose rows' request cannot carry a
 * sort list (breakdown §4.3.1 · §6): the Table sorts by one column there, and the panel says why —
 * the session's own judgment (`catalogTableSliceServable`), so the notice and the Preview agree.
 */
function CatalogTableSortNotice({ listId }: { listId: NodeId }) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const revision = useGraphRevision();
  const table = useBoundTable(listId);
  const endpoints = useDataStore((state) => state.apiEndpoints);
  const several = useMemo(() => {
    void revision;
    const node = workspace.runtime.graph.getEntry(listId);
    if (node?.kind !== "node") return false;
    const own = node.props.allowsMultiSort as { value?: unknown } | undefined;
    return own?.value === true;
  }, [listId, revision, workspace]);
  if (!several || !table || table.useMockData !== false) return null;
  const endpoint = [...endpoints.values()].find((item) =>
    item.targetCollectionId
      ? item.targetCollectionId === table.id
      : item.targetCollection === table.name,
  );
  if (!endpoint) return null;
  const servable = catalogTableSliceServable(
    {
      remote: true,
      // (`load({sortDescriptor})` — the endpoint's own template names one column.)
      readsSortTemplate: JSON.stringify(endpoint).includes("sortDescriptor"),
      ...(endpoint.querySerialization
        ? { format: endpoint.querySerialization }
        : {}),
    },
    "sort",
  );
  if (servable.accepts === "whole") return null;
  return (
    <p className="datatable-api-hint" role="status">
      {t(`dataView.multiSortRefused_${servable.reason}`)}
    </p>
  );
}

/**
 * ADR-315 Phase 5 증분 5g — a bound Table with 「Row pinning」 on whose rows are a server's pages
 * on an endpoint that names no request for rows by key (breakdown §4.3.1 · §6): the Table pins no
 * row (a pinned row of another page could not be shown) — the session's own judgment.
 */
function CatalogTableRowPinsNotice({ listId }: { listId: NodeId }) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const revision = useGraphRevision();
  const table = useBoundTable(listId);
  const endpoints = useDataStore((state) => state.apiEndpoints);
  const on = useMemo(() => {
    void revision;
    const node = workspace.runtime.graph.getEntry(listId);
    if (node?.kind !== "node") return false;
    const own = node.props.allowsRowPinning as { value?: unknown } | undefined;
    return own?.value === true;
  }, [listId, revision, workspace]);
  if (!on || !table || table.useMockData !== false) return null;
  const endpoint = [...endpoints.values()].find((item) =>
    item.targetCollectionId
      ? item.targetCollectionId === table.id
      : item.targetCollection === table.name,
  );
  if (!endpoint) return null;
  const servable = catalogTableSliceServable(
    {
      remote: true,
      ...(endpoint.querySerialization
        ? { format: endpoint.querySerialization }
        : {}),
    },
    "pins",
  );
  if (servable.accepts === "whole") return null;
  return (
    <p className="datatable-api-hint" role="status">
      {t("dataView.tableRowPinsRefused")}
    </p>
  );
}

/**
 * ADR-315 Phase 3 — a bound Table's 「Search」 switch (breakdown §5.2 · §6 — a feature by name:
 * on places a SearchField before the Table, its text the Table's search over its searchable
 * Columns; off takes the rule — and the SearchField it placed — away). On a Table whose rows'
 * request carries no search the switch says why the search does not run, and a 「Fuzzy」 match the
 * server answers says it is the server's 「Contains」 — the session's own judgment
 * (`catalogTableSliceServable`), so the panel and the Preview agree.
 */
function CatalogTableSearchSwitch({ listId }: { listId: NodeId }) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const revision = useGraphRevision();
  const table = useBoundTable(listId);
  const endpoints = useDataStore((state) => state.apiEndpoints);
  const graph = workspace.runtime.graph;
  const read = useMemo(() => {
    void revision;
    const node = graph.getEntry(listId);
    if (node?.kind !== "node") return undefined;
    try {
      if (definitionTypeName(graph, node.definitionId) !== "Table")
        return undefined;
    } catch {
      return undefined;
    }
    const match = node.props.searchMatch as { value?: unknown } | undefined;
    return {
      on: catalogTableSearchRules(graph, listId).length > 0,
      fuzzy: match?.value === "fuzzy",
    };
  }, [graph, listId, revision]);
  if (!read || !table) return null;
  const endpoint =
    table.useMockData === false
      ? [...endpoints.values()].find((item) =>
          item.targetCollectionId
            ? item.targetCollectionId === table.id
            : item.targetCollection === table.name,
        )
      : undefined;
  const format = endpoint?.querySerialization;
  const servable = catalogTableSliceServable(
    { remote: !!endpoint, ...(format ? { format } : {}) },
    "search",
  );
  // (The server answers the search where the request carries the Table's view.)
  const served = !!format && format.kind !== "none";
  return (
    <>
      <PropertySwitch
        label={t("dataView.tableSearch")}
        isSelected={read.on}
        onChange={(selected) => {
          if (selected === read.on) return;
          run(
            selected
              ? catalogTableSearchCommand(
                  graph,
                  { tableId: listId, label: t("dataView.tableSearchLabel") },
                  workspace.newId,
                ).command
              : catalogRemoveTableSearchCommand(graph, listId),
          );
        }}
      />
      {servable.accepts === "none" ? (
        <p className="datatable-api-hint" role="status">
          {t(`dataView.tableSearchRefused_${servable.reason}`)}
        </p>
      ) : read.fuzzy && served ? (
        <p className="datatable-api-hint" role="status">
          {t("dataView.tableSearchFuzzyServed")}
        </p>
      ) : null}
    </>
  );
}

/**
 * ADR-315 Phase 4 증분 4d — a Table's 「Column visibility menu」 switch (breakdown §5.3 · §6): on
 * places a Menu before the Table that lists its columns (checked = shown — the viewer's Table
 * state); off takes the menus connected to the Table away. Any Table — the columns are its
 * authored Columns, bound or not.
 */
function CatalogTableColumnsSwitch({ listId }: { listId: NodeId }) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const revision = useGraphRevision();
  const graph = workspace.runtime.graph;
  const on = useMemo(() => {
    void revision;
    const node = graph.getEntry(listId);
    if (node?.kind !== "node") return undefined;
    try {
      if (definitionTypeName(graph, node.definitionId) !== "Table")
        return undefined;
    } catch {
      return undefined;
    }
    return catalogTableColumnChoosers(graph, listId).length > 0;
  }, [graph, listId, revision]);
  if (on === undefined) return null;
  return (
    <PropertySwitch
      label={t("dataView.tableColumnChooser")}
      isSelected={on}
      onChange={(selected) => {
        if (selected === on) return;
        const command = selected
          ? catalogTableColumnChooserCommand(
              {
                tableId: listId,
                label: t("dataView.tableColumnChooserLabel"),
              },
              workspace.newId,
            ).command
          : catalogRemoveTableColumnChoosersCommand(graph, listId);
        if (command) run(command);
      }}
    />
  );
}

/**
 * S2 체크리스트 §9.3 (6-6) — a Table Column's 「Editable」 (S2 `EditableCell`): on makes its body
 * cells S2's editable cell (the value with its edit button, the Form its popover opens — a save
 * updates the row, the Form's When `onSubmit` saves it with a `callEndpoint` Do); off undoes it.
 */
function CatalogColumnEditableSwitch({ nodeId }: { nodeId: NodeId }) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const revision = useGraphRevision();
  const graph = workspace.runtime.graph;
  const column = useMemo(
    () => ({ kind: "node", id: nodeId }) as const,
    [nodeId],
  );
  const on = useMemo(() => {
    void revision;
    const node = graph.getEntry(nodeId);
    if (node?.kind !== "node") return undefined;
    try {
      if (definitionTypeName(graph, node.definitionId) !== "Column")
        return undefined;
    } catch {
      return undefined;
    }
    return catalogColumnEditableOn(graph, column);
  }, [graph, nodeId, column, revision]);
  if (on === undefined) return null;
  return (
    <PropertySwitch
      label={t("dataView.tableColumnEditable")}
      isSelected={on}
      onChange={(selected) => {
        if (selected === on) return;
        const editor = catalogColumnEditorOf(graph, column);
        if (selected && !editor) return;
        run(
          catalogColumnEditableCommand(
            graph,
            column,
            selected,
            workspace.newId,
            {
              edit: (label) =>
                t("dataView.tableColumnEditLabel", { column: label }),
            },
            editor,
          ),
        );
      }}
    />
  );
}

/**
 * ADR-341 Decision 6 — a Column's 「Cell display」: its body cells show the field as text, a status
 * light or a Badge (the last two read a choice's color · grade). Not offered where the cells are
 * editable or hold other content.
 */
function CatalogColumnDisplaySelect({ nodeId }: { nodeId: NodeId }) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const revision = useGraphRevision();
  const graph = workspace.runtime.graph;
  const column = useMemo(
    () => ({ kind: "node", id: nodeId }) as const,
    [nodeId],
  );
  const display = useMemo(() => {
    void revision;
    const node = graph.getEntry(nodeId);
    if (node?.kind !== "node") return undefined;
    try {
      if (definitionTypeName(graph, node.definitionId) !== "Column")
        return undefined;
    } catch {
      return undefined;
    }
    return tableColumnDisplay(graph, column);
  }, [graph, nodeId, column, revision]);
  if (display === undefined) return null;
  return (
    <PropertySelect
      label={t("dataView.tableColumnDisplay")}
      value={display}
      options={[
        { value: "text", label: t("dataView.tableColumnDisplayText") },
        {
          value: "statusLight",
          label: t("dataView.tableColumnDisplayStatusLight"),
        },
        { value: "badge", label: t("dataView.tableColumnDisplayBadge") },
      ]}
      translateOptions={false}
      onChange={(value) => {
        if (value === display) return;
        run(
          catalogColumnDisplayCommand(
            graph,
            column,
            value as "text" | "statusLight" | "badge",
            workspace.newId,
          ),
        );
      }}
    />
  );
}

/**
 * ADR-315 Phase 5 증분 5c — a bound Table's 「Totals row」: on fills its footer with a row whose cells
 * read each Column's 「Group · totals aggregate」 over every row its state keeps; off removes it.
 */
function CatalogTableTotalsSwitch({ listId }: { listId: NodeId }) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const revision = useGraphRevision();
  const graph = workspace.runtime.graph;
  const on = useMemo(() => {
    void revision;
    const node = graph.getEntry(listId);
    if (node?.kind !== "node") return undefined;
    try {
      if (definitionTypeName(graph, node.definitionId) !== "Table")
        return undefined;
    } catch {
      return undefined;
    }
    return catalogTableTotalsOn(graph, listId);
  }, [graph, listId, revision]);
  if (on === undefined) return null;
  return (
    <PropertySwitch
      label={t("dataView.tableTotalsRow")}
      isSelected={on}
      onChange={(selected) => {
        if (selected === on) return;
        run(
          catalogTableTotalsCommand(graph, listId, selected, workspace.newId),
        );
      }}
    />
  );
}

/**
 * ADR-315 Phase 5 증분 5g — a bound Table whose endpoint pages its rows and that groups (a
 * Column's 「Grouped」), totals (「Totals row」) or nests them (a parent · children field): the
 * Table loads every row up to the cap and runs those here (breakdown §4.3.1 · §6 — not blocked,
 * said). The session's own judgment (`catalogTableSliceServable` `loaded`).
 */
function CatalogTableWholeRowsNotice({ listId }: { listId: NodeId }) {
  const { t, formatNumber } = useI18n();
  const workspace = useCatalogWorkspace();
  const revision = useGraphRevision();
  const table = useBoundTable(listId);
  const endpoints = useDataStore((state) => state.apiEndpoints);
  const graph = workspace.runtime.graph;
  const endpoint =
    table && table.useMockData === false
      ? [...endpoints.values()].find((item) =>
          item.targetCollectionId
            ? item.targetCollectionId === table.id
            : item.targetCollection === table.name,
        )
      : undefined;
  const wanted = useMemo(() => {
    void revision;
    const node = graph.getEntry(listId);
    // (An endpoint that pages: a cursor, or a page size its query format sends.)
    if (
      node?.kind !== "node" ||
      !endpoint ||
      (!endpoint.responseMapping?.cursorPath &&
        endpoint.querySerialization?.pageSize === undefined)
    )
      return false;
    try {
      if (definitionTypeName(graph, node.definitionId) !== "Table")
        return false;
    } catch {
      return false;
    }
    // (The author's grouping: a Column record's 「Grouped」 — the Canvas resolves the header.)
    const records = workspace.root.domInputs;
    const record = records.get(workspace.recordsOfNode(listId)[0] ?? "");
    const header = record?.children
      .map((id) => records.get(id))
      .find((part) => part?.ruleId === "TableHeader");
    const slices = [
      ...((header?.children ?? []).some(
        (id) => records.get(id)?.props.defaultGrouped === true,
      )
        ? ["grouping" as const]
        : []),
      ...(catalogTableTotalsOn(graph, listId) ? ["totals" as const] : []),
      ...(node.binding?.fieldMap.children ||
      bindsHierarchy(node.binding?.fieldMap)
        ? ["tree" as const]
        : []),
    ];
    const format = endpoint.querySerialization;
    // (The Columns' 「Aggregate」 — one the server does not run loads every row too.)
    const aggregates = (header?.children ?? []).flatMap((id) => {
      const fn = records.get(id)?.props.aggregate;
      return typeof fn === "string" ? [fn] : [];
    });
    return slices.some(
      (slice) =>
        catalogTableSliceServable(
          { remote: true, ...(format ? { format } : {}) },
          slice,
          aggregates,
        ).accepts === "loaded",
    );
  }, [endpoint, graph, listId, revision, workspace]);
  const serializer = useViewSerializer(wanted);
  if (!wanted || !serializer) return null;
  return (
    <p className="datatable-api-hint" role="status">
      {t("dataView.tableWholeRows", {
        cap: formatNumber(serializer.VIEW_LOCAL_LOAD_CAP),
      })}
    </p>
  );
}

/**
 * ADR-315 Phase 5 증분 5e — a bound Table's 「Detail row」 switch: a Row after its Row template's
 * cells (one cell over every column) that each data row expands to (`tableDetail.ts`).
 */
function CatalogTableDetailSwitch({ listId }: { listId: NodeId }) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const revision = useGraphRevision();
  const graph = workspace.runtime.graph;
  const on = useMemo(() => {
    void revision;
    const node = graph.getEntry(listId);
    if (node?.kind !== "node" || !node.binding) return undefined;
    try {
      if (definitionTypeName(graph, node.definitionId) !== "Table")
        return undefined;
    } catch {
      return undefined;
    }
    return catalogTableDetailOn(graph, listId);
  }, [graph, listId, revision]);
  if (on === undefined) return null;
  return (
    <PropertySwitch
      label={t("dataView.tableDetailRow")}
      isSelected={on}
      onChange={(selected) => {
        if (selected === on) return;
        run(
          catalogTableDetailCommand(graph, listId, selected, workspace.newId),
        );
      }}
    />
  );
}

/** A list's fields for a condition · a grouping: its own and those through its references. */
function useViewFields(table: DataTable | undefined): CatalogFilterField[] {
  const collections = useCollections();
  return useMemo(
    () => catalogViewFields(table, collections),
    [collections, table],
  );
}

const rowsOf = (table: DataTable | undefined): readonly unknown[] =>
  (table?.useMockData ? table.mockData : table?.runtimeData) ?? [];

/** One connection: its summary row and, opened, its detail (comparison · skip · variable). */
function ConnectionRow({
  connection,
  table,
  open,
  justMade,
  onToggle,
  showList,
}: {
  connection: CatalogFilterConnection;
  table: DataTable | undefined;
  open: boolean;
  justMade: boolean;
  onToggle: () => void;
  showList?: boolean;
}) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const graph = workspace.runtime.graph;
  const { condition, listId } = connection;
  const fieldId = condition.fields[0]?.[0]?.replace(/^data:field:/, "");
  const field = table?.schema.find((item) => item.id === fieldId);
  const typeName = (nodeId: string) => {
    const node = graph.getEntry(nodeId);
    if (node?.kind !== "node") return nodeId;
    if (node.name) return node.name;
    try {
      return definitionTypeName(graph, node.definitionId);
    } catch {
      return nodeId;
    }
  };
  const op = (value: ViewComparison) => t(`dataView.op_${value}`);
  // (ADR-284 Phase 6 — 「또는 조건 추가」 copies the condition for another field: the field is
  //  edited here — plants' search over the common and the scientific name.)
  const viewFields = useViewFields(table);
  const fieldValue = (condition.fields[0] ?? []).join("|");
  // ADR-343 — a value may name the shown route's `:name` or a field of the item around the list.
  const valueSources = useMemo(
    () => catalogViewValueSources(graph, listId),
    [graph, listId],
  );
  const valueSourceOptions = [
    { value: "", label: t("dataView.valueSourceLiteral") },
    ...valueSources.routeParams.map((name) => ({
      value: formatRuleValueRef({ from: "params", name, path: [] }),
      label: `${t("interactions.valueGroupParams")} › ${name}`,
    })),
    ...valueSources.rowFields.map((field) => ({
      value: formatRuleValueRef({ from: "row", field: field.id, path: [] }),
      label: `${t("interactions.valueGroupRow")} › ${field.name}`,
    })),
  ];
  const controls = connection.controls.map((control) =>
    typeName(control.nodeId),
  );
  const summary = t("dataView.summary", {
    field: field?.key ?? fieldId ?? "?",
    op: op(condition.op),
    control: controls.join(", ") || t("dataView.noControl"),
  });
  const offered = VIEW_COMPARISONS_BY_KIND[viewFieldKind(field?.type)];
  // (A comparison the kind does not offer — a sorted Chart's picked days — still shows as it is.)
  const ops = offered.includes(condition.op)
    ? offered
    : [condition.op, ...offered];
  const edit = (patch: Parameters<typeof catalogEditFilterCondition>[2]) =>
    run(catalogEditFilterCondition(listId, condition.id, patch));
  const skip =
    condition.skip === undefined || condition.skip === "empty"
      ? ""
      : String(condition.skip);
  return (
    <div className="data-view-connection" data-open={open || undefined}>
      <div className="data-view-connection-row">
        <Button
          className="data-view-connection-summary"
          onPress={onToggle}
          aria-expanded={open}
        >
          {showList ? `${typeName(listId)} · ` : ""}
          {summary}
        </Button>
        <div className="data-view-connection-actions">
          <PropertyRowMenu
            label={t("dataView.actions", { name: summary })}
            items={[
              { id: "edit", label: t("dataView.edit") },
              { id: "or", label: t("dataView.orAdd") },
              { id: "unlink", label: t("dataView.unlink") },
            ]}
            onAction={(id) => {
              if (id === "edit") onToggle();
              if (id === "or")
                run(
                  catalogOrFilterCondition(
                    listId,
                    condition.id,
                    `${condition.id}-or-${crypto.randomUUID().slice(0, 4)}`,
                  ),
                );
              if (id === "unlink")
                run(catalogRemoveFilterCondition(listId, condition.id));
            }}
          />
        </div>
      </div>
      {open ? (
        <div
          className="data-view-connection-detail"
          {...(justMade ? { role: "status" } : {})}
        >
          {justMade ? (
            <p className="data-view-made">{t("dataView.made")}</p>
          ) : null}
          {viewFields.length > 1 ? (
            <PropertySelect
              label={t("dataView.field")}
              value={fieldValue}
              options={viewFields.map((item) => ({
                value: catalogFieldPath(item).join("|"),
                label: item.key,
              }))}
              translateOptions={false}
              onChange={(value) => {
                const next = viewFields.find(
                  (item) => catalogFieldPath(item).join("|") === value,
                );
                if (!next) return;
                const kind = viewFieldKind(next.type);
                edit({
                  fields: [catalogFieldPath(next)],
                  // (A comparison the new field's kind does not offer becomes its first.)
                  ...(VIEW_COMPARISONS_BY_KIND[kind].includes(condition.op)
                    ? {}
                    : { op: VIEW_COMPARISONS_BY_KIND[kind][0]! }),
                });
              }}
            />
          ) : null}
          <PropertySelect
            label={t("dataView.comparison")}
            value={condition.op}
            options={ops.map((value) => ({ value, label: op(value) }))}
            translateOptions={false}
            onChange={(value) => edit({ op: value as ViewComparison })}
          />
          {!connection.variable &&
          condition.op !== "exists" &&
          condition.op !== "notExists" &&
          !Array.isArray(condition.value) ? (
            <PropertyInput
              label={t("dataView.fixedValue")}
              value={
                condition.value === undefined ? "" : String(condition.value)
              }
              onChange={(value) =>
                edit({
                  value:
                    viewFieldKind(field?.type) === "number" &&
                    value.trim() !== "" &&
                    Number.isFinite(Number(value))
                      ? Number(value)
                      : viewFieldKind(field?.type) === "boolean"
                        ? value === "true"
                        : value,
                })
              }
            />
          ) : null}
          {!connection.variable &&
          condition.op !== "exists" &&
          condition.op !== "notExists" &&
          !Array.isArray(condition.value) &&
          (valueSources.routeParams.length || valueSources.rowFields.length) ? (
            <PropertySelect
              label={t("dataView.valueSource")}
              value={
                typeof condition.value === "string" &&
                valueSourceOptions.some((o) => o.value === condition.value)
                  ? condition.value
                  : ""
              }
              options={valueSourceOptions}
              translateOptions={false}
              onChange={(value) => edit({ value: value === "" ? "" : value })}
            />
          ) : null}
          {condition.enabled === undefined && connection.variable ? (
            <PropertyInput
              label={t("dataView.skip")}
              value={skip}
              placeholder={t("dataView.skipEmpty")}
              onChange={(value) =>
                edit(
                  value.trim() ? { skip: value.trim() } : { skip: undefined },
                )
              }
            />
          ) : null}
          <p className="data-view-detail-line">
            {t("dataView.variableLine", {
              variable: connection.variable?.name ?? "—",
              control: controls.join(", ") || t("dataView.noControl"),
            })}
          </p>
          <ConnectionRun connection={connection} table={table} />
        </div>
      ) : null}
    </div>
  );
}

/** The add form: field → control (a new one, a fixed value or one placed on the page). */
function AddForm({
  fields,
  kindChoice = true,
  existing = [],
  onCreate,
  onCancel,
}: {
  fields: readonly { id: string; key: string; type?: string }[];
  /** false: the field only (the control is already chosen — 「Connect」 an unread variable). */
  kindChoice?: boolean;
  /** The page's placed filter controls (「기존 · RadioGroup」). */
  existing?: readonly { value: ExistingKind; label: string }[];
  onCreate: (fieldId: string, kind: AddKind) => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const [fieldId, setFieldId] = useState(fields[0]?.id ?? "");
  // (The control follows the field's type until one is chosen — a boolean is a Checkbox.)
  const [chosen, setChosen] = useState<AddKind | null>(null);
  const fallback = catalogDefaultFilterKind(
    fields.find((field) => field.id === fieldId)?.type,
  );
  const kind = chosen ?? (KINDS.includes(fallback) ? fallback : KINDS[0]!);
  return (
    <div className="data-view-add-form">
      {fields.length ? (
        <PropertySelect
          label={t("dataView.field")}
          value={fieldId}
          options={fields.map((field) => ({
            value: field.id,
            label: field.key,
          }))}
          translateOptions={false}
          onChange={setFieldId}
        />
      ) : (
        <p className="data-view-detail-line">{t("dataView.noFields")}</p>
      )}
      {kindChoice ? (
        <PropertySelect
          label={t("dataView.control")}
          value={kind}
          // The page's placed controls first — wiring one already there is the likelier wish
          //   (사용자 결정 2026-11-12); the new kinds follow. The default stays the field's kind.
          options={[
            ...existing,
            ...KINDS.map((value) => ({
              value: value as string,
              label: kindLabel(t, value),
            })),
          ]}
          translateOptions={false}
          onChange={(value) => setChosen(value as AddKind)}
        />
      ) : null}
      <div className="data-view-add-actions">
        <Button
          className="control-button"
          data-variant="primary"
          isDisabled={!fieldId}
          onPress={() => onCreate(fieldId, kind)}
        >
          {t("dataView.create")}
        </Button>
        <Button className="control-button" onPress={onCancel}>
          {t("dataView.cancel")}
        </Button>
      </div>
    </div>
  );
}

/** Picking a literal opens a draft. Only the committed date is a document edit. */
function PeriodAsOf({
  value,
  sources,
  onChange,
}: {
  value: string;
  sources: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const { t } = useI18n();
  const [typing, setTyping] = useState(false);
  const known = sources.some((option) => option.value === value);
  const literal = typing || !known;
  const commit = (next: string) => {
    setTyping(false);
    if (next !== value) onChange(next);
  };
  return (
    <>
      <PropertySelect
        label={t("dataView.periodAsOf")}
        value={literal ? "literal" : value}
        translateOptions={false}
        optionValueMode="literal"
        options={[
          ...sources,
          { value: "literal", label: t("dataView.valueSourceLiteral") },
        ]}
        onChange={(next) =>
          next === "literal" ? setTyping(true) : commit(next)
        }
      />
      {literal && (
        <PropertyInput
          label={t("dataView.periodAsOfDate")}
          value={known ? "" : value}
          onChange={(next) => commit(next.trim())}
        />
      )}
    </>
  );
}

/**
 * ADR-343 Decision 4 — 「현재 유효만」: a period of the list's collection asked about a moment. No
 * value = now (the session's clock); the 「기준일」 choice reads a date · a variable · the route's value ·
 * the item around the list instead. A condition is one row: its period, its reference day, remove.
 */
function PeriodConditions({
  listId,
  table,
}: {
  listId: NodeId;
  table: DataTable | undefined;
}) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const revision = useGraphRevision();
  const graph = workspace.runtime.graph;
  const periods = table?.periods ?? [];
  const conditions = useMemo(() => {
    void revision;
    return catalogPeriodConditions(graph, listId);
  }, [graph, listId, revision]);
  const sources = useMemo(() => {
    void revision;
    return catalogViewValueSources(graph, listId);
  }, [graph, listId, revision]);
  const variables = useMemo(() => {
    void revision;
    return catalogVisibleVariableEntries(graph, listId).filter(
      (variable) => variable.valueType === "string",
    );
  }, [graph, listId, revision]);
  if (!periods.length && !conditions.length) return null;
  const labelOf = (id: string) => {
    const period = periods.find((item) => item.id === id);
    return period?.label ?? period?.id ?? id;
  };
  const sourceOptions = [
    { value: "", label: t("dataView.periodNow") },
    ...variables.map((variable) => ({
      value: formatRuleValueRef({
        from: "var",
        variableId: variable.id,
        path: [],
      }),
      label: `${t("interactions.valueGroupVariable")} › ${variable.name}`,
    })),
    ...sources.routeParams.map((name) => ({
      value: formatRuleValueRef({ from: "params", name, path: [] }),
      label: `${t("interactions.valueGroupParams")} › ${name}`,
    })),
    ...sources.rowFields.map((field) => ({
      value: formatRuleValueRef({ from: "row", field: field.id, path: [] }),
      label: `${t("interactions.valueGroupRow")} › ${field.name}`,
    })),
  ];
  const addable = periods.filter(
    (period) =>
      !conditions.some(
        (condition) =>
          condition.period === period.id && condition.op === "validAt",
      ),
  );
  return (
    <div className="data-view-periods">
      {conditions.map((condition) => {
        const value =
          typeof condition.value === "string" ? condition.value : "";
        return (
          <div key={condition.id} className="data-view-connection">
            <div className="data-view-connection-row">
              <span className="data-view-connection-summary">
                {t("dataView.periodValid", {
                  period: labelOf(condition.period ?? ""),
                })}
              </span>
              <Button
                className="control-button"
                onPress={() =>
                  run(catalogRemoveFilterCondition(listId, condition.id))
                }
              >
                {t("dataView.unlink")}
              </Button>
            </div>
            <PeriodAsOf
              key={`${listId}:${value}`}
              value={value}
              sources={sourceOptions}
              onChange={(next) =>
                run(
                  catalogEditFilterCondition(listId, condition.id, {
                    value: next || undefined,
                  }),
                )
              }
            />
          </div>
        );
      })}
      {addable.length > 0 && (
        <Button
          className="control-button"
          data-variant="add"
          onPress={() =>
            run(
              catalogPeriodConditionCommand(
                {
                  listId,
                  period: addable[0]!.id,
                  label: t("dataView.periodValidOnly"),
                },
                workspace.newId,
              ).command,
            )
          }
        >
          {t("dataView.periodValidOnly")}
        </Button>
      )}
    </div>
  );
}

/** A bound list's 「검색 · 필터」 (the end of its Collection section). */
export function CatalogListFilterSection({ listId }: { listId: NodeId }) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const revision = useGraphRevision();
  const table = useBoundTable(listId);
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [madeId, setMadeId] = useState<string | null>(null);
  const connections = useMemo(() => {
    void revision;
    return catalogFilterConnections(workspace.runtime.graph, listId);
  }, [listId, revision, workspace]);
  const fields = useViewFields(table);
  // 「기존 · …」 — the page's placed filter controls (a ComboBox's two by their value's shape).
  const existing = useMemo(() => {
    void revision;
    const graph = workspace.runtime.graph;
    const placed = catalogFilterControlsOnPage(graph, listId);
    return placed.map(({ nodeId, kind }) => {
      const several =
        placed.filter((item) => item.nodeId === nodeId).length > 1;
      const shape = catalogFilterControl(kind)?.shape;
      const name = nodeLabel(graph, nodeId);
      return {
        value: existingKind(kind, nodeId),
        label: t("dataView.existingControl", {
          control:
            several && shape
              ? `${name} · ${t(`dataView.shape_${shape}`)}`
              : name,
        }),
      };
    });
  }, [listId, revision, t, workspace]);
  const create = (fieldId: string, kind: AddKind) => {
    const field = fields.find((item) => item.id === fieldId);
    if (!field) return;
    const placed = parseExisting(kind);
    if (kind === STATIC) {
      const { command, created } = catalogStaticConditionCommand(
        { listId, field, label: t("dataView.add") },
        workspace.newId,
      );
      if (!run(command)) return;
      setAdding(false);
      setOpenId(created.conditionId);
      setMadeId(created.conditionId);
      return;
    }
    const { command, created } = catalogFilterCommand(
      workspace.runtime.graph,
      {
        listId,
        field,
        kind: placed?.kind ?? (kind as CatalogFilterControlKind),
        control: placed ? { nodeId: placed.nodeId } : { insert: true },
        values: catalogFieldValues(rowsOf(table), field),
        allLabel: t("dataView.allOption"),
        label: t("dataView.add"),
        // (ADR-315 Phase 3 — a new picker's items are the field's candidate values, read from
        //  the data: every value, not the 20 sampled here.)
        liveItems: {
          viewName: t("dataView.viewName", {
            list:
              ((): string => {
                const node = workspace.runtime.graph.getEntry(listId);
                return (node?.kind === "node" && node.name) || "";
              })() ||
              table?.name ||
              "",
          }),
        },
      },
      workspace.newId,
    );
    if (!run(command)) return;
    setAdding(false);
    setOpenId(created.conditionId);
    setMadeId(created.conditionId);
  };
  return (
    <fieldset className="properties-aria data-view-section">
      <legend className="fieldset-legend">{t("dataView.section")}</legend>
      {/* (ADR-320 — the list's filter bar: add one, or the one that filters it.) */}
      <CatalogListFilterBarRow listId={listId} />
      <SharedView listId={listId} />
      <PeriodConditions listId={listId} table={table} />
      {connections.map((connection) => (
        <ConnectionRow
          key={connection.condition.id}
          connection={connection}
          table={table}
          open={openId === connection.condition.id}
          justMade={madeId === connection.condition.id}
          onToggle={() => {
            setMadeId(null);
            setOpenId((id) =>
              id === connection.condition.id ? null : connection.condition.id,
            );
          }}
        />
      ))}
      {adding ? (
        <AddForm
          fields={fields}
          existing={existing}
          onCreate={create}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <Button
          className="control-button"
          data-variant="add"
          onPress={() => setAdding(true)}
        >
          {t("dataView.add")}
        </Button>
      )}
      <UnreadVariables listId={listId} table={table} />
      <SortFollow listId={listId} />
      <DerivedViews listId={listId} table={table} />
    </fieldset>
  );
}

/**
 * 「정렬 따라가기」 (Decision 5 · §9.4-6) — from a Table: another list follows its sort; from
 * another list: it follows a Table's. One action (`catalogSortFollowCommand`) either way. A list
 * already sorted by a variable shows that variable.
 */
function SortFollow({ listId }: { listId: NodeId }) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const revision = useGraphRevision();
  const graph = workspace.runtime.graph;
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<NodeId | undefined>();
  const info = useMemo(() => {
    void revision;
    const node = graph.getEntry(listId);
    const binding = node?.kind === "node" ? node.binding : undefined;
    const typeName = (id: NodeId) => {
      const entry = graph.getEntry(id);
      try {
        return entry?.kind === "node"
          ? definitionTypeName(graph, entry.definitionId)
          : "";
      } catch {
        return "";
      }
    };
    const sort =
      binding?.view?.sort ??
      (() => {
        const shared = binding?.viewId
          ? graph.getEntry(binding.viewId)
          : undefined;
        return shared?.kind === "view" ? shared.sort : undefined;
      })();
    const sortEntry = sort?.find((entry) => "variableId" in entry);
    const sortVariable =
      sortEntry && "variableId" in sortEntry
        ? graph.getEntry(sortEntry.variableId)
        : undefined;
    const isTable = typeName(listId) === "Table";
    const pageId = catalogNodePage(graph as never, listId);
    const others = pageId
      ? catalogFilterTargets(graph, pageId as EntryId<"page">).filter(
          (id) => id !== listId && (isTable ? true : typeName(id) === "Table"),
        )
      : [];
    return {
      isTable,
      sortName:
        sortVariable?.kind === "stateVariable" ? sortVariable.name : undefined,
      others: others.map((id) => {
        const entry = graph.getEntry(id);
        return {
          id,
          label:
            (entry?.kind === "node" && entry.name) ||
            `${typeName(id)} · ${id.slice(-4)}`,
        };
      }),
    };
  }, [graph, listId, revision]);
  if (info.sortName)
    return (
      <p className="data-view-detail-line">
        {t("dataView.sortFollowing", { variable: info.sortName })}
      </p>
    );
  if (!info.others.length) return null;
  if (!picking)
    return (
      <Button
        className="control-button"
        data-variant="add"
        onPress={() => setPicking(true)}
      >
        {t("dataView.sortFollow")}
      </Button>
    );
  const target = picked ?? info.others[0]!.id;
  return (
    <div className="data-view-add-form">
      <PropertySelect
        label={t(info.isTable ? "dataView.sortFollower" : "dataView.sortTable")}
        value={target}
        options={info.others.map((item) => ({
          value: item.id,
          label: item.label,
        }))}
        translateOptions={false}
        onChange={(value) => setPicked(value as NodeId)}
      />
      <div className="data-view-add-actions">
        <Button
          className="control-button"
          data-variant="primary"
          onPress={() => {
            const { command } = catalogSortFollowCommand(
              info.isTable
                ? {
                    tableId: listId,
                    followerIds: [target],
                    label: t("dataView.sortFollow"),
                  }
                : {
                    tableId: target,
                    followerIds: [listId],
                    label: t("dataView.sortFollow"),
                  },
              workspace.newId,
            );
            if (run(command)) setPicking(false);
          }}
        >
          {t("dataView.create")}
        </Button>
        <Button className="control-button" onPress={() => setPicking(false)}>
          {t("dataView.cancel")}
        </Button>
      </div>
    </div>
  );
}

/**
 * ADR-284 G4 — the derived views of a list (Decision 7): 「결과 수 표시」 (a Text with the count of
 * the list's view), 「묶기로 목록 만들기」 · 「묶기로 열 만들기」 (a field → a ListBox of its groups ·
 * kanban columns). Each is one action; the list's built-in view is promoted to the shared view
 * the derived view reads (no condition copied).
 */
function DerivedViews({
  listId,
  table,
}: {
  listId: NodeId;
  table: DataTable | undefined;
}) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const [grouping, setGrouping] = useState<
    "list" | "columns" | "value" | "count" | null
  >(null);
  const fields = useViewFields(table);
  const collections = useCollections();
  const [fieldId, setFieldId] = useState("");
  const [everyValue, setEveryValue] = useState(false);
  const graph = workspace.runtime.graph;
  // (「참조 값 표시」 — a field through a reference; 「참조하는 행 수」 — another collection's
  // reference field pointing at this one.)
  // (The fields the rows carry as cells — ADR-338: a 「Page」 field's are the page's name · route.)
  const cellKeys = new Set(
    referenceCellFields(
      table?.schema,
      viewRunReferences(collections as never),
    ).map((field) => field.key),
  );
  const pathFields = fields.filter(
    (field) => field.path && cellKeys.has(field.key),
  );
  const referring = table ? relatedCollectionsOf(collections, table) : [];
  const options =
    grouping === "value"
      ? pathFields.map((field) => ({
          value: field.id,
          label: field.key.replace(".", " › "),
        }))
      : grouping === "count"
        ? referring.map((related) => ({
            value: `${related.collectionId}|${related.field.id}`,
            label: `${related.collectionName}.${related.field.key}`,
          }))
        : fields.map((field) => ({ value: field.id, label: field.key }));
  const chosen =
    fieldId && options.some((item) => item.value === fieldId)
      ? fieldId
      : (options[0]?.value ?? "");
  const viewName = () => {
    const node = graph.getEntry(listId);
    return t("dataView.viewName", {
      list: (node?.kind === "node" && node.name) || table?.name || "",
    });
  };
  const group = () => {
    if (grouping === "value") {
      const field = pathFields.find((item) => item.id === chosen);
      if (!field) return;
      const { command } = catalogReferenceValueCommand(
        {
          listId,
          field,
          label: t("dataView.referenceValue"),
        },
        workspace.newId,
      );
      if (run(command)) setGrouping(null);
      return;
    }
    if (grouping === "count") {
      const hit = referring.find(
        (related) => `${related.collectionId}|${related.field.id}` === chosen,
      );
      const key = table?.schema.find((item) => item.id === hit?.keyFieldId);
      if (!hit || !key?.id) return;
      const { command } = catalogReferenceCountCommand(
        {
          listId,
          from: {
            collectionId: hit.collectionId,
            collectionName: hit.collectionName,
            field: { id: hit.field.id, key: hit.field.key, type: "reference" },
          },
          keyField: { id: key.id, key: key.key },
          text: t("dataView.countText"),
          label: t("dataView.referenceCount"),
        },
        workspace.newId,
      );
      if (run(command)) setGrouping(null);
      return;
    }
    const field = fields.find((item) => item.id === chosen);
    if (!field || !grouping) return;
    const plan = {
      listId,
      viewName: viewName(),
      field,
      label: t(
        grouping === "list" ? "dataView.groupList" : "dataView.groupColumns",
      ),
    };
    const { command } =
      grouping === "list"
        ? catalogGroupListCommand(
            graph,
            { ...plan, emptyGroups: everyValue },
            workspace.newId,
          )
        : catalogGroupColumnsCommand(
            graph,
            { ...plan, values: catalogFieldValues(rowsOf(table), field) },
            workspace.newId,
          );
    if (run(command)) setGrouping(null);
  };
  if (grouping)
    return (
      <div className="data-view-add-form">
        <PropertySelect
          label={t(
            grouping === "value"
              ? "dataView.referenceField"
              : grouping === "count"
                ? "dataView.referringField"
                : "dataView.groupField",
          )}
          value={chosen}
          options={options}
          translateOptions={false}
          onChange={setFieldId}
        />
        {grouping === "list" ? (
          <PropertyCheckbox
            label={t("dataView.everyValue")}
            isSelected={everyValue}
            onChange={setEveryValue}
          />
        ) : null}
        <div className="data-view-add-actions">
          <Button
            className="control-button"
            data-variant="primary"
            isDisabled={!options.length}
            onPress={group}
          >
            {t("dataView.create")}
          </Button>
          <Button className="control-button" onPress={() => setGrouping(null)}>
            {t("dataView.cancel")}
          </Button>
        </div>
      </div>
    );
  return (
    <>
      <Button
        className="control-button"
        data-variant="add"
        onPress={() => {
          const { command } = catalogResultCountCommand(
            graph,
            {
              listId,
              viewName: viewName(),
              text: t("dataView.countText"),
              label: t("dataView.resultCount"),
            },
            workspace.newId,
          );
          run(command);
        }}
      >
        {t("dataView.resultCount")}
      </Button>
      <Button
        className="control-button"
        data-variant="add"
        onPress={() => {
          const { command } = catalogResultCountCommand(
            graph,
            {
              listId,
              viewName: viewName(),
              text: t("dataView.appliedText"),
              label: t("dataView.appliedCount"),
              aggregate: "applied",
            },
            workspace.newId,
          );
          run(command);
        }}
      >
        {t("dataView.appliedCount")}
      </Button>
      <Button
        className="control-button"
        data-variant="add"
        onPress={() => setGrouping("list")}
      >
        {t("dataView.groupList")}
      </Button>
      <Button
        className="control-button"
        data-variant="add"
        onPress={() => setGrouping("columns")}
      >
        {t("dataView.groupColumns")}
      </Button>
      {pathFields.length ? (
        <Button
          className="control-button"
          data-variant="add"
          onPress={() => setGrouping("value")}
        >
          {t("dataView.referenceValue")}
        </Button>
      ) : null}
      {referring.length ? (
        <Button
          className="control-button"
          data-variant="add"
          onPress={() => setGrouping("count")}
        >
          {t("dataView.referenceCount")}
        </Button>
      ) : null}
    </>
  );
}

/** A node's display name (its own, else its component type). */
function nodeLabel(
  graph: ReturnType<typeof useCatalogWorkspace>["runtime"]["graph"],
  id: string,
): string {
  const node = graph.getEntry(id);
  if (node?.kind !== "node") return id;
  if (node.name) return node.name;
  try {
    return definitionTypeName(graph, node.definitionId);
  } catch {
    return id;
  }
}

/**
 * Decision 7 — a shared view: who reads it (「이 보기를 N 개가 봅니다」 — a change reaches them all)
 * and 「이 목록에서만」 (the list keeps a copy as its own). A built-in view with conditions offers
 * 「이름 붙여 공유」 (another list on the same data reads it instead of its own).
 */
function SharedView({ listId }: { listId: NodeId }) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const revision = useGraphRevision();
  const graph = workspace.runtime.graph;
  const [sharing, setSharing] = useState(false);
  const [name, setName] = useState("");
  // (「없음」 is a key of its own — an empty value reads as no choice.)
  const [other, setOther] = useState<string>("none");
  const info = useMemo(() => {
    void revision;
    const shared = catalogSharedViewOf(graph, listId);
    const node = graph.getEntry(listId);
    const binding = node?.kind === "node" ? node.binding : undefined;
    const own = binding?.view;
    const pageId = catalogNodePage(graph as never, listId);
    // (A Chart whose range filters this list cannot read the same view — it would filter itself.)
    const followed = new Set(
      catalogFilterConnections(graph, listId).flatMap((connection) =>
        connection.controls.flatMap((control) =>
          control.ruleId ? [] : [control.nodeId],
        ),
      ),
    );
    const others = pageId
      ? catalogFilterTargets(graph, pageId as EntryId<"page">).filter((id) => {
          if (id === listId || followed.has(id)) return false;
          const entry = graph.getEntry(id);
          // (A list on the same data — not a one-item read such as a result count's Text.)
          return (
            entry?.kind === "node" &&
            entry.binding?.collectionId === binding?.collectionId &&
            entry.binding?.key === undefined
          );
        })
      : [];
    return {
      shared,
      shareable: !shared && !!own && (own.where.items.length > 0 || !!own.sort),
      others,
    };
  }, [graph, listId, revision]);
  // (Lists on the data that do not read the shared view yet — 「함께 볼 목록」.)
  // (A list reading another shared view keeps it — 「이 목록에서만」 there first.)
  const joinable: string[] = info.shared
    ? info.others.filter((id) => {
        const entry = graph.getEntry(id);
        return entry?.kind === "node" && !entry.binding?.viewId;
      })
    : [];
  const joining = (joinable.includes(other) ? other : joinable[0]) as NodeId;
  if (info.shared)
    return (
      <div className="data-view-shared">
        <p className="data-view-detail-line">
          {t("dataView.sharedLine", {
            name: info.shared.view.name,
            count: info.shared.users.length,
          })}
        </p>
        {info.shared.users.length > 1 ? (
          <Button
            className="control-button"
            onPress={() => run(catalogSplitSharedView(graph, listId))}
          >
            {t("dataView.splitHere")}
          </Button>
        ) : null}
        {joinable.length ? (
          <>
            <PropertySelect
              label={t("dataView.shareWith")}
              value={joining}
              options={joinable.map((id) => ({
                value: id,
                label: nodeLabel(graph, id),
              }))}
              translateOptions={false}
              onChange={setOther}
            />
            <Button
              className="control-button"
              onPress={() =>
                run(catalogJoinSharedView(info.shared!.view.id, [joining]))
              }
            >
              {t("dataView.shareJoin")}
            </Button>
          </>
        ) : null}
      </div>
    );
  if (!info.shareable) return null;
  if (!sharing)
    return (
      <ActionButton className="control-button" onPress={() => setSharing(true)}>
        {t("dataView.shareView")}
      </ActionButton>
    );
  return (
    <div className="data-view-add-form">
      <PropertyInput
        label={t("dataView.shareName")}
        value={name}
        onChange={setName}
      />
      {info.others.length ? (
        <PropertySelect
          label={t("dataView.shareWith")}
          value={other}
          options={[
            { value: "none", label: t("dataView.shareNone") },
            ...info.others.map((id) => ({
              value: id,
              label: nodeLabel(graph, id),
            })),
          ]}
          translateOptions={false}
          onChange={setOther}
        />
      ) : null}
      <div className="data-view-add-actions">
        <Button
          className="control-button"
          data-variant="primary"
          isDisabled={!name.trim()}
          onPress={() => {
            if (
              run(
                catalogShareView(
                  {
                    listId,
                    name: name.trim(),
                    otherIds: other !== "none" ? [other as NodeId] : [],
                  },
                  workspace.newId,
                ),
              )
            )
              setSharing(false);
          }}
        >
          {t("dataView.create")}
        </Button>
        <Button className="control-button" onPress={() => setSharing(false)}>
          {t("dataView.cancel")}
        </Button>
      </div>
    </div>
  );
}

/**
 * §9.3-9 — a control on the page sets a variable no list reads (the variable and the rule were made
 * by hand): it is named here, with 「이 목록의 조건으로 연결」 (the condition reads that variable — no
 * second variable or rule).
 */
function UnreadVariables({
  listId,
  table,
}: {
  listId: NodeId;
  table: DataTable | undefined;
}) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const revision = useGraphRevision();
  const graph = workspace.runtime.graph;
  const [connecting, setConnecting] = useState<string | null>(null);
  const unread = useMemo(() => {
    void revision;
    return catalogUnreadFilterVariables(graph, listId);
  }, [graph, listId, revision]);
  const fields = useViewFields(table);
  if (!unread.length) return null;
  return (
    <>
      {unread.map((item) => (
        <div className="data-view-unread" key={item.variableId}>
          <p className="data-view-detail-line" role="note">
            {t("dataView.unreadLine", {
              control: nodeLabel(graph, item.controlId),
              variable: item.name,
            })}
          </p>
          {connecting === item.variableId ? (
            <AddForm
              fields={fields}
              kindChoice={false}
              onCreate={(fieldId) => {
                const field = fields.find((entry) => entry.id === fieldId);
                const node = graph.getEntry(item.controlId);
                let kind: CatalogFilterControlKind;
                try {
                  kind =
                    (node?.kind === "node" &&
                      catalogFilterKindOfType(
                        definitionTypeName(graph, node.definitionId),
                      )) ||
                    "SearchField";
                } catch {
                  kind = "SearchField";
                }
                if (!field) return;
                const { command } = catalogFilterCommand(
                  graph,
                  {
                    listId,
                    field,
                    kind,
                    control: { nodeId: item.controlId },
                    values: catalogFieldValues(rowsOf(table), field),
                    allLabel: t("dataView.allOption"),
                    reuseVariableId: item.variableId as never,
                    label: t("dataView.connectUnread"),
                  },
                  workspace.newId,
                );
                if (run(command)) setConnecting(null);
              }}
              onCancel={() => setConnecting(null)}
            />
          ) : (
            <Button
              className="control-button"
              onPress={() => setConnecting(item.variableId)}
            >
              {t("dataView.connectUnread")}
            </Button>
          )}
        </div>
      ))}
    </>
  );
}

/** A reference's value: the running Preview's (when it reports), else the variable's default. */
function useViewResolver(listId: NodeId) {
  const workspace = useCatalogWorkspace();
  const projectVariables = useDataStore((state) => state.variables);
  const subscribe = useCallback(
    (notify: () => void) => workspace.subscribePreviewValues(notify),
    [workspace],
  );
  const running = useSyncExternalStore(
    subscribe,
    () => workspace.previewValues,
  );
  const graph = workspace.runtime.graph;
  const valueOf = useCallback(
    (variableId: string): { value: unknown } | undefined => {
      if (running && Object.prototype.hasOwnProperty.call(running, variableId))
        return { value: running[variableId] };
      const entry = graph.getEntry(variableId);
      if (entry?.kind === "stateVariable")
        return {
          value:
            entry.defaultValue === "" &&
            (entry.valueType === "object" || entry.valueType === "array")
              ? null
              : entry.defaultValue,
        };
      if (variableId.startsWith("data:variable:")) {
        const id = variableId.slice("data:variable:".length);
        const project = [...projectVariables.values()].find(
          (variable) => variable.id === id,
        );
        return project ? { value: project.defaultValue } : undefined;
      }
      return undefined;
    },
    [graph, projectVariables, running],
  );
  const resolve = useCallback(
    (value: unknown): { value: unknown } | undefined => {
      if (typeof value !== "string" || !value.startsWith("!")) return { value };
      const match = /^!var\.([^.]+)((?:\.[^.]+)*)$/.exec(value);
      if (!match) return undefined;
      const read = valueOf(match[1]!);
      if (!read) return undefined;
      let current = read.value;
      for (const segment of (match[2] ?? "").split(".").filter(Boolean))
        current =
          current !== null && typeof current === "object"
            ? (current as Record<string, unknown>)[segment]
            : undefined;
      return { value: current };
    },
    [valueOf],
  );
  void listId;
  return { running: running !== undefined, valueOf, resolve };
}

/**
 * Decision 11 — the connection as it runs: the variable's current value (the Preview's, else 「실행
 * 전」 and the default), each local row's verdict on the condition (the evaluator's own judge —
 * `explainViewRow`), or for an API collection the request it sends and what it cannot send (rows the
 * server did not return have no local reason).
 */
function ConnectionRun({
  connection,
  table,
}: {
  connection: CatalogFilterConnection;
  table: DataTable | undefined;
}) {
  const { t, formatNumber } = useI18n();
  const workspace = useCatalogWorkspace();
  const graph = workspace.runtime.graph;
  const endpoints = useDataStore((state) => state.apiEndpoints);
  const { running, valueOf, resolve } = useViewResolver(connection.listId);
  const show = (value: unknown) =>
    value === undefined || value === null || value === ""
      ? t("dataView.empty")
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);
  const variableValue = connection.variable
    ? valueOf(connection.variable.id)?.value
    : undefined;
  const list = graph.getEntry(connection.listId);
  const binding = list?.kind === "node" ? list.binding : undefined;
  const queries = binding ? catalogBindingViews(graph, binding) : undefined;
  const schema = useViewFields(table);
  // (ADR-291 — the verdicts read computed cells: rendered again once the formula engine loads,
  //   not left on the cells read before it.)
  useFormulaEngine(schemaHasFormula(schema));
  const local = table?.useMockData !== false;
  const endpoint = !local
    ? [...endpoints.values()].find((item) =>
        item.targetCollectionId
          ? item.targetCollectionId === table?.id
          : item.targetCollection === table?.name,
      )
    : undefined;
  const rows = local ? rowsOf(table).slice(0, 8) : [];
  const label = (row: unknown) => {
    const record = (row ?? {}) as Record<string, unknown>;
    const text = schema.find(
      (field) => typeof record[field.key] === "string" && field.key !== "id",
    );
    return String((text && record[text.key]) ?? record.id ?? "");
  };
  const verdict = (value: string) => t(`dataView.verdict_${value}`);
  const serializer = useViewSerializer(!!endpoint?.querySerialization);
  const served =
    serializer && endpoint?.querySerialization && queries
      ? {
          // (ADR-320 Decision 4 — a condition's key the endpoint's own URL already has is not
          //  sent: the request and the limits read the endpoint's keys as the session does.)
          request: serializer.serializeViewQueries(
            endpoint.querySerialization,
            { queries, schema, resolve },
            endpoint.method,
            undefined,
            undefined,
            serializer.endpointUrlKeys(endpoint),
          ),
          limits: serializer.viewQueryLimits(
            endpoint.querySerialization,
            { queries, schema },
            endpoint.method,
            serializer.endpointUrlKeys(endpoint),
          ),
          cap: formatNumber(serializer.VIEW_LOCAL_LOAD_CAP),
        }
      : undefined;
  const request = served?.request;
  const limits = served?.limits ?? [];
  return (
    <div className="data-view-run">
      <p className="data-view-detail-line">
        {connection.variable
          ? running
            ? t("dataView.currentValue", { value: show(variableValue) })
            : t("dataView.beforeRun", { value: show(variableValue) })
          : null}
      </p>
      {local && queries && rows.length ? (
        <ul className="data-view-rows" aria-label={t("dataView.rows")}>
          {rows.map((row, index) => {
            const verdicts = explainViewRow(row, { queries, schema, resolve });
            const own = verdicts.get(connection.condition.id) ?? "skip";
            const shown =
              (verdicts.get(queries[queries.length - 1]!.where.id) ??
                "match") !== "miss";
            return (
              <li key={index} data-shown={shown}>
                {t("dataView.rowLine", {
                  row: label(row),
                  verdict: verdict(own),
                  shown: shown
                    ? t("dataView.rowShown")
                    : t("dataView.rowHidden"),
                })}
              </li>
            );
          })}
        </ul>
      ) : null}
      {!local ? (
        <>
          <p className="data-view-detail-line">
            {endpoint?.querySerialization
              ? request?.body
                ? t("dataView.requestBody", {
                    body: JSON.stringify(request.body),
                  })
                : t("dataView.requestParams", {
                    params:
                      request?.params
                        .map(([key, value]) => `${key}=${value}`)
                        .join("&") || t("dataView.empty"),
                  })
              : t("dataView.requestNone")}
          </p>
          {limits.length ? (
            <ul className="data-view-limits" aria-label={t("dataView.limits")}>
              {limits.map((warning, index) => (
                <li key={index}>
                  {t(`datatable.apiQueryWarn${warning.code}`, {
                    condition: warning.conditionId ?? "",
                    comparison: warning.comparison ?? "",
                    field: warning.field ?? "",
                    aggregate: warning.aggregate ?? "",
                    cap: served?.cap ?? "",
                  })}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="data-view-detail-line">{t("dataView.serverRows")}</p>
        </>
      ) : null}
    </div>
  );
}

/** 선택한 표의 상태 섹션에서만 열·행·필터 설정을 구성한다. */
export function CatalogTableFilterSettings({
  nodeId,
  bound,
}: {
  nodeId: NodeId;
  bound: boolean;
}) {
  // (ADR-315 Phase 4 — the Table's 「Column visibility menu」: a Menu of its columns — any Table,
  //  bound or not: the columns are its authored Columns.)
  const columns = (
    <>
      <CatalogTableColumnsSwitch key={`columns:${nodeId}`} listId={nodeId} />
      {/* (S2 체크리스트 §9.3 — a Column's 「Editable」: S2 `EditableCell` for its body cells.) */}
      <CatalogColumnEditableSwitch key={`editable:${nodeId}`} nodeId={nodeId} />
      {/* (ADR-341 Decision 6 — a Column's 「Cell display」.) */}
      <CatalogColumnDisplaySelect key={`display:${nodeId}`} nodeId={nodeId} />
    </>
  );
  return bound ? (
    <>
      <CatalogTableSortNotice key={`sort:${nodeId}`} listId={nodeId} />
      {/* (ADR-315 Phase 5 증분 5g — why 「Row pinning」 pins no row on its endpoint.) */}
      <CatalogTableRowPinsNotice key={`pins:${nodeId}`} listId={nodeId} />
      {/* (ADR-315 Phase 3 — the Table's 「Search」: a SearchField wired to its search text.) */}
      <CatalogTableSearchSwitch key={`search:${nodeId}`} listId={nodeId} />
      {/* (ADR-315 Phase 5 증분 5c — the Table's 「Totals row」: its footer's row of aggregates.) */}
      <CatalogTableTotalsSwitch key={`totals:${nodeId}`} listId={nodeId} />
      {/* (ADR-315 Phase 5 증분 5e — the Table's 「Detail row」: a row each data row expands to.) */}
      <CatalogTableDetailSwitch key={`detail:${nodeId}`} listId={nodeId} />
      {/* (ADR-315 Phase 5 증분 5g — a paged endpoint's grouping · totals · tree load every row.) */}
      <CatalogTableWholeRowsNotice key={`whole:${nodeId}`} listId={nodeId} />
      {columns}
    </>
  ) : (
    columns
  );
}
