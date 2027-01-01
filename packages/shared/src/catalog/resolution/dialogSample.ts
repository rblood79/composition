import { activeHierarchy, listedHierarchy } from "../../collections/hierarchy";
import {
  scheduleDraftAllDay,
  schedulePeriodEnd,
} from "../runtime/scheduleDraftDates";
import {
  FILTER_STRINGS,
  CATALOG_FILTER_SHOWN_VALUES,
  SEARCHED_VALUES,
  candidateText,
  filterRangeStartLabel,
  filterValueCollator,
  isEmptyValue,
} from "../runtime/columnFilterStrings";
import { catalogLocalized } from "../runtime/localizedStrings";
import { resolveToken } from "@composition/rendering/renderers/utils/tokenResolver";
import {
  catalogOwnedPartName,
  catalogPartSource,
} from "../document/originFork";
import {
  COLUMN_FILTER_TEMPLATE,
  EVENT_EDITOR_TEMPLATE,
  GANTT_CREATE_MODAL_TEMPLATE,
  GANTT_EDITOR_TEMPLATE,
} from "../document/dialogIdentity";
import { catalogGanttTableOf } from "../document/ganttIdentity";
import { ganttAddTaskNode, ganttAxisPart } from "./ganttGroup";
import { ganttWords } from "../document/ganttLabels";
import { canParentGanttTask } from "../runtime/ganttTaskCreation";
import { catalogBindingValue } from "../runtime/dataBinding";
import { ganttAccess, ganttDraft } from "../runtime/tableTimelineEditing";
import {
  editScheduleTarget,
  newScheduleTarget,
  scheduleFieldAccess,
  type ScheduleDraft,
} from "../runtime/scheduleEditing";
import { ganttBadgeColors, ganttBarColor } from "../rule/ganttBarColors";
import { withRowKey } from "./resolver";
// 저장된 Open에서 최초로 보여줄 데이터를 읽는다. 표시용 값만 투영하며 Layers의 주소는 보존한다.
import type { CatalogGraph } from "../document/graph";
import type { NodeEntry, NodeId, PropValue } from "../document/types";
import { FILTER_BAR_ORIGIN_ID } from "../document/filterBarOrigins";
import { catalogFilterBarStartTree } from "../runtime/filterBar";
import {
  catalogFieldPathOf,
  catalogTableFacetQueries,
  type CatalogRowField,
  CATALOG_FACET_COUNT,
} from "../runtime/tableStateQuery";
import {
  catalogColumnFilterConditionId,
  catalogFilterColumnCondition,
} from "../runtime/filterScope";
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
import { referenceCellFields } from "../../collections/referenceCells";
import { catalogReferenceTargets } from "../runtime/referenceTargets";
import {
  VIEW_COMPARISONS_BY_KIND,
  viewFieldKind,
  isRelativeDateOp,
} from "../../collections/view/comparison";
import type { CatalogTableState } from "../runtime/tableState";
import { CATALOG_COLUMN_HIDDEN_PROP } from "../runtime/tableTracks";
import type { CatalogRecordLookup } from "../runtime/presence";
import type { EventCalendarSource } from "../runtime/eventCalendarSource";
import type { CatalogRowSource, ResolvedCatalogNode } from "./resolver";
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
  colors?: readonly string[];
  mode?: "light" | "dark";
  values?: readonly { label: string; count: string }[];
  /** A picker part's options in place of its list's items, by part name (its first item the row). */
  options?: Readonly<Record<string, readonly { key: string; label: string }[]>>;
  /** The record types `options` finds the list and its label Text by. */
  typeOf?: TypeOf;
  /** A part's label shown in place of its own (`undefined` keeps it), by part name. */
  relabel?: Readonly<Record<string, (label: unknown) => string | undefined>>;
};
type TypeOf = (node: ResolvedCatalogNode) => string;
type Columns = (
  node: ResolvedCatalogNode,
) => { column: ResolvedCatalogNode; key: string }[];

/** The first value that passes — without copying a Map's values into an array. */
function firstOf<T>(
  values: Iterable<T>,
  test: (value: T) => unknown,
): T | undefined {
  for (const value of values) if (test(value)) return value;
  return undefined;
}

/**
 * A picker's options drawn as its list's items — the DOM's `ganttDialogChoices` `options`: the
 * list's first item is the row, each option its `id` and its label Text (`slot="label"`).
 */
function withOptions(
  picker: ResolvedCatalogNode,
  options: readonly { key: string; label: string }[],
  typeOf: TypeOf,
): ResolvedCatalogNode {
  const relabel = (
    node: ResolvedCatalogNode,
    label: string,
  ): ResolvedCatalogNode =>
    node.props.slot === "label"
      ? { ...node, props: { ...node.props, children: label } }
      : {
          ...node,
          children: node.children.map((child) => relabel(child, label)),
        };
  // (An item is an origin instance whose first child is its ListBoxItem root: the key goes on both.)
  const keyed = (
    node: ResolvedCatalogNode,
    key: string,
  ): ResolvedCatalogNode =>
    typeOf(node) === "ListBoxItem" || !node.children[0]
      ? { ...node, props: { ...node.props, id: key } }
      : {
          ...node,
          props: { ...node.props, id: key },
          children: [keyed(node.children[0], key), ...node.children.slice(1)],
        };
  // (The field shows the chosen option's label — Canvas draws a SelectValue's own text, bound to
  //  the Select's `{placeholder}` before this projection; the DOM's RAC reads the value.)
  const chosen = options.find((option) => option.key === picker.props.value);
  const visit = (node: ResolvedCatalogNode): ResolvedCatalogNode => {
    if (chosen && typeOf(node) === "SelectValue")
      return { ...node, props: { ...node.props, children: chosen.label } };
    // (A picker's ListBox holds the ListBox origin's instance, which holds its root: the items are
    //  under the innermost.)
    if (
      typeOf(node) === "ListBox" &&
      node.children[0] &&
      typeOf(node.children[0]) !== "ListBox"
    ) {
      const row = node.children[0];
      return {
        ...node,
        children: options.map(({ key, label }, index) => {
          const item = relabel(keyed(row, key), label);
          return index ? withRowKey(item, key) : item;
        }),
      };
    }
    return { ...node, children: node.children.map(visit) };
  };
  return visit(picker);
}

function columnSample(
  graph: CatalogGraph,
  owner: NodeEntry,
  table: ResolvedCatalogNode,
  columns: Columns,
  rows: CatalogRowSource,
  locale: string,
  state?: CatalogTableState,
): Sample | undefined {
  const binding = owner.binding;
  const collection = binding && graph.getEntry(binding.collectionId);
  if (!binding || collection?.kind !== "collection") return;
  const query = catalogBindingQuery(graph, binding, owner.id, undefined);
  const schema = collection.schema.flatMap(({ id, key, type }) =>
    id && key ? [{ id, key, type }] : [],
  );
  const own = query?.queries.length
    ? viewSchemaAt({ queries: query.queries, schema }, query.queries.length)
    : schema;
  // (ADR-338 — the reference cells its rows carry, as the running Table's fields.)
  const fields: readonly (CatalogRowField & { key: string; type?: string })[] =
    query?.queries.some((item) => item.groupBy || item.aggregates)
      ? own
      : [
          ...own,
          ...referenceCellFields(
            collection.schema,
            catalogReferenceTargets(graph),
          ),
        ];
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
    const facetRows =
      rows(
        {
          ...binding,
          query: {
            values: query?.values ?? {},
            names: query?.names ?? [],
            queries: catalogTableFacetQueries(
              query?.queries,
              filters && { where: filters.items },
              catalogFieldPathOf(fields, key)!,
              catalogColumnFilterConditionId(key),
            ),
          },
        },
        "records",
        owner.id,
        table.instancePath,
      ) ?? [];
    const items =
      kind === "boolean"
        ? [
            { value: true, count: "" },
            { value: false, count: "" },
          ]
        : facetRows.map((row) => ({
            value: row.values[key],
            count: String(row.values[CATALOG_FACET_COUNT] ?? ""),
          }));
    const collator = filterValueCollator(locale);
    const ordered = items
      .filter((it) => !isEmptyValue(it.value))
      .sort((a, b) =>
        typeof a.value === "number" && typeof b.value === "number"
          ? a.value - b.value
          : collator.compare(String(a.value), String(b.value)),
      );
    const relative =
      kind === "date" &&
      draft.op !== "between" &&
      CATALOG_RELATIVE_DATE_OPS.includes(draft.op);
    const listed =
      !(relative && catalogRelativeDateOf(draft.text)) &&
      (catalogFilterPicksMany(draft.op) ||
        ((draft.op === "equals" || draft.op === "notEquals") &&
          items.length > 0));
    const ranged = ordered.length > 0 && (kind === "number" || kind === "date");
    const visible = (show: boolean) => ({ catalogDialogHidden: !show });
    const strings = catalogLocalized(FILTER_STRINGS, locale);
    const labels = [...ordered, ...items.filter((it) => isEmptyValue(it.value))]
      .slice(0, CATALOG_FILTER_SHOWN_VALUES)
      .map(({ value, count }) => ({
        label:
          kind === "boolean"
            ? value
              ? strings.yes
              : strings.no
            : candidateText(value, strings),
        count,
      }));
    return {
      target: key,
      values: listed ? labels : undefined,
      anchor: `${column.instancePath.join("/")}::${column.sourceId}`,
      fields: {
        op: { value: draft.op },
        date: visible(relative),
        "range-fields": visible(direct),
        unit: visible(isRelativeDateOp(draft.op)),
        range: {
          ...visible(ranged),
          ...(ranged
            ? {
                children: strings.range(
                  String(ordered[0]!.value),
                  String(ordered.at(-1)!.value),
                ),
              }
            : {}),
        },
        search: visible(listed && items.length > SEARCHED_VALUES),
        values: visible(listed),
        failed: visible(false),
        more: {
          ...visible(listed && items.length > labels.length),
          children: strings.more(items.length - labels.length),
        },
        loaded: visible(false),
        from: { catalogDialogHidden: !direct, value: draft.text },
        to: {
          catalogDialogHidden: !direct || draft.op !== "between",
          value: draft.to,
        },
      },
      relabel: {
        from: (label) => filterRangeStartLabel(draft.op, label, strings),
      },
    };
  }
}

function calendarDraftFields(
  draft: ScheduleDraft,
  resourceLabel?: string,
): Record<string, Values> {
  const granularity = draft.allDay ? "day" : "minute";
  return {
    title: { value: draft.label },
    resource: { value: resourceLabel ?? String(draft.resource ?? "") },
    allDay: { isSelected: draft.allDay },
    // (One date, or the start and the end — a day range shows its last day.)
    date: { value: draft.start, granularity },
    start: { value: draft.start, granularity },
    end: { value: schedulePeriodEnd(draft.end, draft.allDay), granularity },
  };
}

function sampleParts(
  graph: CatalogGraph,
  node: ResolvedCatalogNode,
  sample: Sample,
  prefix: string,
  inherited?: Values,
): ResolvedCatalogNode {
  const key = catalogOwnedPartName(graph, node.sourceId, prefix) ?? "";
  const label = sample.relabel?.[key]?.(node.props.label);
  const writes =
    label === undefined
      ? (sample.fields?.[key] ?? inherited)
      : { ...(sample.fields?.[key] ?? inherited), label };
  if (key === "values" && sample.values && node.children[0]) {
    const template = node.children[0];
    return {
      ...node,
      props: { ...node.props, ...writes },
      children: sample.values.map(({ label, count }, index) => {
        const row = sampleParts(
          graph,
          template,
          {
            target: String(index),
            fields: {
              "row-label": { children: label },
              "row-count": { children: count },
            },
          },
          prefix,
        );
        return index ? withRowKey(row, String(index)) : row;
      }),
    };
  }
  if (key === "color" && sample.colors && node.children[0]) {
    const template = node.children[0];
    return {
      ...node,
      props: { ...node.props, ...writes },
      children: sample.colors.map((color, index) => {
        const choice = sampleParts(
          graph,
          template,
          {
            target: color,
            fields: {
              choice: { id: color },
              swatch: {
                color: ganttBarColor(color, (ref) =>
                  String(resolveToken(ref, sample.mode ?? "light")),
                ),
              },
            },
          },
          prefix,
        );
        return index ? withRowKey(choice, color) : choice;
      }),
    };
  }
  const drawn = {
    ...node,
    props: { ...node.props, ...writes },
    children: node.children.map((child, i) =>
      sampleParts(
        graph,
        child,
        sample,
        prefix,
        i === 0 && node.definitionId.includes("origin-component-")
          ? writes
          : undefined,
      ),
    ),
  };
  const options = sample.options?.[key];
  return options && sample.typeOf
    ? withOptions(drawn, options, sample.typeOf)
    : drawn;
}

export type DialogInputs = [
  graph: CatalogGraph,
  owner: NodeEntry,
  body: ResolvedCatalogNode,
  typeOf: TypeOf,
  columns: Columns,
  locale: string,
  state?: CatalogTableState,
  mode?: "light" | "dark",
];

export function projectDialogSample(
  opened: readonly ResolvedCatalogNode[],
  dialogBodyProps: (
    node: ResolvedCatalogNode,
    props: Values,
  ) => ResolvedCatalogNode,
  lookup: CatalogRecordLookup,
  rows: CatalogRowSource,
  ...[graph, owner, body, typeOf, columns, locale, state, mode]: DialogInputs
): ResolvedCatalogNode {
  const type = typeOf(body);
  return {
    ...body,
    children: body.children.map((child) => {
      if (!opened.includes(child)) return child;
      const columnFilter = catalogPartSource(
        graph.library,
        child.sourceId,
      ).endsWith("__column-filter");
      let sample: Sample | undefined;
      // (ADR-334 — a Gantt's data is its Table's binding; the add-task trigger reads the same.)
      const addTask = ganttAddTaskNode(graph, child);
      const ref =
        type === "EventCalendar"
          ? owner.binding
          : (catalogGanttTableOf(graph, owner)?.binding ?? owner.binding);
      const collection = ref && graph.getEntry(ref.collectionId);
      const bound = catalogBindingValue(ref);
      // (ADR-351 Decision 5 — a Gantt's parent field is the hierarchy its Table starts with.)
      const drawnBy = catalogGanttTableOf(graph, owner)?.props;
      const authored = (name: string) => {
        const value = drawnBy?.[name];
        return value?.kind === "set" ? value.value : undefined;
      };
      const shown = activeHierarchy(
        collection?.kind === "collection" ? collection.schema : undefined,
        bound?.fieldMap,
        listedHierarchy({
          treeBy: authored("treeBy"),
          treeFields: authored("treeFields"),
        }),
      );
      const data =
        bound && shown
          ? {
              ...bound,
              fieldMap: { ...bound.fieldMap, parentId: shown.fieldId },
            }
          : bound;
      const access =
        data &&
        scheduleFieldAccess(
          data,
          collection?.kind === "collection" ? collection : undefined,
          type === "EventCalendar" ? "EventCalendar" : "Gantt",
        );
      const hidden = (value: boolean) => ({ catalogDialogHidden: value });
      /**
       * ADR-334 — the Gantt's axis, read from its Table: the Table instance or its collapsed
       * template root. A re-resolve of a dialog alone leaves the Table out of the body (and the
       * add-task trigger stands in the toolbar): read it from the Gantt's drawn record then.
       */
      const ganttScene = () => {
        const path = body.instancePath.join("/");
        let drawn =
          lookup(`${path}::${body.sourceId}`) ?? lookup(`${path}::${owner.id}`);
        while (drawn && drawn.ruleId !== "Gantt")
          drawn = lookup(drawn.parentId);
        const drawnAxis =
          drawn &&
          ganttAxisPart(
            drawn.children,
            (id) => lookup(id)?.props,
            (id) => lookup(id)?.children[0],
          );
        const table =
          ganttAxisPart(
            body.children,
            (node) => node.props,
            (node) => node.children[0],
          )?.table ?? (drawnAxis ? lookup(drawnAxis.table) : undefined);
        return (
          table &&
          tableTimelineScene(
            table.props,
            locale,
            Date.now(),
            undefined,
            undefined,
          )
        );
      };
      if (columnFilter)
        sample = columnSample(graph, owner, body, columns, rows, locale, state);
      else if (addTask) {
        // (The parent picker lists the DOM's choices — 「Top level」 and the tasks a new one may
        //  go under (`GanttAddTaskOrigin` — the same `canParentGanttTask` over the same field
        //  access), not the Select origin's sample items, 사용자 보고 2026-12-05. None — no parent
        //  field, or not writable — drops the field, as the DOM does.)
        const scene = ganttScene();
        const parents = scene
          ? [...scene.trackOf.values()].filter((task) =>
              canParentGanttTask(task, access),
            )
          : [];
        sample = {
          target: "create",
          colors: ganttBadgeColors(),
          typeOf,
          options: parents.length
            ? {
                parent: [
                  {
                    key: "root",
                    label: catalogLocalized(ganttWords, locale).topLevel,
                  },
                  ...parents.map((task) => ({
                    key: task.key,
                    label: task.title,
                  })),
                ],
              }
            : undefined,
          fields: {
            error: hidden(true),
            parent: parents.length ? { value: "root" } : hidden(true),
          },
        };
      } else if (type === "Gantt") {
        const scene = ganttScene();
        const bar =
          scene &&
          firstOf(scene.bars.values(), (bar) => bar.kind !== "summary");
        if (scene && bar) {
          const rights = ganttAccess(access, scene, bar);
          const draft = ganttDraft(bar.task, scene.zone);
          const range =
            !!draft?.end &&
            (rights.end || !rights.start) &&
            (draft.start !== draft.end ||
              draft.instants?.start !== draft.instants?.end);
          const allDay = scheduleDraftAllDay(
            draft?.start ?? "",
            draft?.end || undefined,
          );
          const ownColor = draft?.color;
          sample = {
            target: bar.key,
            colors:
              ownColor && !ganttBadgeColors().includes(ownColor)
                ? [ownColor, ...ganttBadgeColors()]
                : ganttBadgeColors(),
            fields: {
              title: { value: bar.task.title },
              error: hidden(true),
              progress: { value: draft?.progress ?? 0 },
              allDay: {
                isSelected: allDay,
                isDisabled: !rights.start || (range && !rights.end),
              },
              date: {
                ...hidden(range),
                value: draft?.start ?? "",
                granularity: allDay ? "day" : "minute",
              },
              start: {
                ...hidden(!range),
                value: draft?.start ?? "",
                granularity: allDay ? "day" : "minute",
              },
              end: {
                ...hidden(!range),
                value: schedulePeriodEnd(draft?.end ?? "", allDay),
                granularity: allDay ? "day" : "minute",
              },
              "add-end": hidden(range || !rights.end),
              "remove-end": hidden(!range || !rights.end),
              resource: hidden(
                !rights.resource ||
                  !firstOf(
                    scene.trackOf.values(),
                    (t) => t.events && t.resource && !t.readOnly,
                  ),
              ),
              "color-label": hidden(!rights.color),
              color: hidden(!rights.color),
              delete: hidden(!rights.start || !!bar.task.series),
              save: hidden(!Object.values(rights).some(Boolean)),
            },
          };
        }
      } else if (
        body.props.isReadOnly !== true &&
        (!access || access.datesWritable)
      ) {
        const input = catalogEventCalendarInput(
          body.props,
          body.props.defaultDate,
          locale,
        );
        const window = catalogEventCalendarWindow(
          input,
          catalogEventCalendarViewOf(body.props.defaultView),
        );
        const minutes =
          Math.min(
            23,
            Math.max(0, Math.trunc(Number(body.props.dayStartHour) || 0)),
          ) * 60;
        const { draft } = newScheduleTarget(
          window.from,
          minutes,
          eventCalendarSlotMinutes(body.props.slotDuration),
        );
        sample = { target: "create", fields: calendarDraftFields(draft) };
      } else {
        const calendar = lookup(`${body.instancePath.join("/")}::${owner.id}`);
        let view: ReturnType<CatalogRecordLookup>;
        for (const id of calendar?.children ?? []) {
          view = lookup(id);
          if (view?.ruleId === "EventCalendarView") break;
          view = undefined;
        }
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
            resource: n.props.resource,
            resourceLabel: n.props.catalogScheduleResourceLabel as
              string | undefined,
            label: String(n.props.label ?? ""),
          }));
        const rows = projected.length
          ? projected
          : (existing?.rows ?? []).map((n) => ({
              id: n.collectionKey ?? n.key,
              start: n.start,
              end: n.end,
              allDay: n.allDay,
              resource: n.resource,
              resourceLabel: n.resourceLabel,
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
        const draft =
          row &&
          editScheduleTarget(
            { ...row, key: row.id },
            input.timeZone,
            eventCalendarSlotMinutes(body.props.slotDuration),
          )?.draft;
        if (row && draft)
          sample = {
            target: row.id,
            fields: {
              ...calendarDraftFields(draft, row.resourceLabel),
              "edit-heading": { children: row.label },
            },
          };
      }
      if (!sample)
        return dialogBodyProps(child, { catalogDialogUnavailable: true });
      if (type === "EventCalendar") {
        const create = sample.target === "create";
        sample.fields = {
          ...sample.fields,
          heading: hidden(!create),
          "edit-heading": {
            ...sample.fields?.["edit-heading"],
            ...hidden(create),
          },
          error: hidden(true),
          remove: hidden(true),
          save: hidden(!create),
          resource: {
            ...sample.fields?.resource,
            ...hidden(
              access
                ? !access.roles?.resource
                : body.props.defaultView !== "resource" &&
                    !sample.fields?.resource?.value,
            ),
          },
          date: {
            ...sample.fields?.date,
            ...hidden(!access || !!access.roles?.end),
          },
          start: {
            ...sample.fields?.start,
            ...hidden(!!access && !access.roles?.end),
          },
          end: {
            ...sample.fields?.end,
            ...hidden(!!access && !access.roles?.end),
          },
        };
      }
      const prefix = `${
        columnFilter
          ? COLUMN_FILTER_TEMPLATE
          : addTask
            ? GANTT_CREATE_MODAL_TEMPLATE
            : type === "Gantt"
              ? GANTT_EDITOR_TEMPLATE
              : EVENT_EDITOR_TEMPLATE
      }__`;
      const drawn = sampleParts(graph, child, { ...sample, mode }, prefix);
      return dialogBodyProps(drawn, {
        catalogDialogTarget: sample.target,
        ...(sample.anchor ? { catalogDialogColumn: sample.anchor } : {}),
      });
    }),
  };
}
