// 저장된 Open에서 최초로 보여줄 데이터를 읽는다. 표시용 값만 투영하며 Layers의 주소는 보존한다.
import type { CatalogGraph } from "../document/graph";
import type { NodeEntry, NodeId, PropValue } from "../document/types";
import { FILTER_BAR_ORIGIN_ID } from "../document/filterBarOrigins";
import { catalogFilterBarStartTree } from "../runtime/filterBar";
import { catalogFilterColumnCondition } from "../runtime/filterScope";
import {
  catalogColumnFilterDraft,
  catalogFilterPicksMany,
  catalogFilterValueless,
} from "../runtime/tableColumnFilterDraft";
import {
  CATALOG_RELATIVE_DATE_OPS,
  catalogRelativeDateOf,
} from "../runtime/filterRelativeDates";
import { catalogBindingQuery } from "../runtime/viewQuery";
import { viewSchemaAt } from "../../collections/view/evaluate";
import {
  VIEW_COMPARISONS_BY_KIND,
  viewFieldKind,
} from "../../collections/view/comparison";
import type { CatalogTableState } from "../runtime/tableState";
import { CATALOG_COLUMN_HIDDEN_PROP } from "../runtime/tableTracks";
import type { CatalogRecordLookup } from "../runtime/presence";
import type { EventCalendarSource } from "../runtime/eventCalendarSource";
import type { ResolvedCatalogNode } from "./resolver";
import { tableTimelineScene } from "../runtime/tableTimelineScene";
import {
  catalogEventCalendarInput,
  catalogEventCalendarViewOf,
  catalogEventCalendarWindow,
  eventCalendarSlotMinutes,
} from "../runtime/eventCalendar";
import { scheduleRowsInWindow } from "../runtime/scheduleWindowQuery";

type Values = Readonly<Record<string, PropValue>>;
type Sample = {
  target: string;
  fields?: Readonly<Record<string, Values>>;
  anchor?: string;
};
type TypeOf = (node: ResolvedCatalogNode) => string;
type Columns = (
  node: ResolvedCatalogNode,
) => { column: ResolvedCatalogNode; key: string }[];

function columnSample(
  graph: CatalogGraph,
  owner: NodeEntry,
  table: ResolvedCatalogNode,
  columns: Columns,
  state?: CatalogTableState,
): Sample | undefined {
  const binding = owner.binding;
  const collection = binding && graph.getEntry(binding.collectionId);
  if (!binding || collection?.kind !== "collection") return;
  const query = catalogBindingQuery(graph, binding, owner.id, undefined);
  const schema = collection.schema.flatMap(({ id, key, type }) =>
    id && key ? [{ id, key, type }] : [],
  );
  const fields = query?.queries.length
    ? viewSchemaAt({ queries: query.queries, schema }, query.queries.length)
    : schema;
  for (const { column, key } of columns(table)) {
    if (
      column.props.allowsFiltering !== true ||
      column.props[CATALOG_COLUMN_HIDDEN_PROP]
    )
      continue;
    const field = fields.find((entry) => entry.key === key);
    if (!field) continue;
    let filters = state?.filters;
    if (!state)
      for (const id of graph.instancesOf(FILTER_BAR_ORIGIN_ID)) {
        const bar = graph.getEntry(id as NodeId);
        if (bar?.kind === "node" && bar.filtersOf?.includes(owner.id)) {
          filters = catalogFilterBarStartTree(bar);
          break;
        }
      }
    const kind = viewFieldKind(field.type);
    const draft = catalogColumnFilterDraft({
      kind,
      ops: VIEW_COMPARISONS_BY_KIND[kind],
      condition: catalogFilterColumnCondition(filters, key),
    });
    const direct =
      kind !== "boolean" &&
      !catalogFilterValueless(draft.op) &&
      !catalogFilterPicksMany(draft.op) &&
      !(
        kind === "date" &&
        CATALOG_RELATIVE_DATE_OPS.includes(draft.op) &&
        catalogRelativeDateOf(draft.text)
      );
    return {
      target: key,
      anchor: `${column.instancePath.join("/")}::${column.sourceId}`,
      fields: {
        from: { catalogDialogHidden: !direct, value: draft.text },
        to: {
          catalogDialogHidden: !direct || draft.op !== "between",
          value: draft.to,
        },
      },
    };
  }
}

function sampleParts(
  node: ResolvedCatalogNode,
  values: Sample["fields"],
  inherited?: Values,
): ResolvedCatalogNode {
  const key = node.sourceId.split("__").at(-1)!;
  const writes = values?.[key] ?? inherited;
  return {
    ...node,
    props: { ...node.props, ...writes },
    children: node.children.map((child, i) =>
      sampleParts(
        child,
        values,
        i === 0 && node.definitionId.includes("origin-component-")
          ? writes
          : undefined,
      ),
    ),
  };
}

export type DialogInputs = [
  graph: CatalogGraph,
  owner: NodeEntry,
  body: ResolvedCatalogNode,
  typeOf: TypeOf,
  columns: Columns,
  locale: string,
  state?: CatalogTableState,
];

export function projectDialogSample(
  opened: readonly ResolvedCatalogNode[],
  dialogBodyProps: (
    node: ResolvedCatalogNode,
    props: Values,
  ) => ResolvedCatalogNode,
  lookup: CatalogRecordLookup,
  ...[graph, owner, body, typeOf, columns, locale, state]: DialogInputs
): ResolvedCatalogNode {
  const type = typeOf(body);
  return {
    ...body,
    children: body.children.map((child) => {
      if (!opened.includes(child)) return child;
      let sample: Sample | undefined;
      if (child.sourceId.endsWith("__column-filter"))
        sample = columnSample(graph, owner, body, columns, state);
      else if (type === "Table") {
        const scene = tableTimelineScene(
          body.props,
          locale,
          Date.now(),
          undefined,
          state?.timeline,
        );
        const bar =
          scene &&
          [...scene.bars.values()].find((bar) => bar.kind !== "summary");
        if (bar)
          sample = {
            target: bar.key,
            fields: { title: { value: bar.task.title } },
          };
      } else if (body.props.isReadOnly !== true) sample = { target: "create" };
      else {
        const calendar = lookup(`${body.instancePath.join("/")}::${owner.id}`);
        const view = calendar?.children
          .map(lookup)
          .find((child) => child?.ruleId === "EventCalendarView");
        const serialized = view?.derivedProps?._eventCalendarView;
        const existing: EventCalendarSource | undefined =
          typeof serialized === "string" ? JSON.parse(serialized) : undefined;
        // 증분 투영에서 편집 중인 Modal만 들어올 수 있다. 이미 그려진 뷰의 현재 일정도 읽는다.
        const projected = body.children
          .filter((n) => typeOf(n) === "EventCalendarEvent")
          .map((n) => ({
            id: String(n.props.id ?? n.sourceId),
            start: n.props.start,
            end: n.props.end,
            allDay: n.props.allDay,
            label: String(n.props.label ?? ""),
          }));
        const rows = projected.length
          ? projected
          : (existing?.rows ?? []).map((n) => ({
              id: n.collectionKey ?? n.key,
              start: n.start,
              end: n.end,
              allDay: n.allDay,
              label: n.label,
            }));
        const input = catalogEventCalendarInput(
          body.props,
          body.props.defaultDate,
          locale,
        );
        const window = catalogEventCalendarWindow(
          input,
          catalogEventCalendarViewOf(existing?.view ?? body.props.defaultView),
        );
        const kept = scheduleRowsInWindow(rows, (n) => n, window, {
          timeZone: input.timeZone,
          defaultDurationMinutes: eventCalendarSlotMinutes(
            body.props.slotDuration,
          ),
        });
        const row = kept.rows[0]?.row;
        if (row)
          sample = { target: row.id, fields: { title: { value: row.label } } };
      }
      if (!sample)
        return dialogBodyProps(child, { catalogDialogUnavailable: true });
      const drawn = sampleParts(child, sample.fields);
      return dialogBodyProps(drawn, {
        catalogDialogTarget: sample.target,
        ...(sample.anchor ? { catalogDialogColumn: sample.anchor } : {}),
      });
    }),
  };
}
