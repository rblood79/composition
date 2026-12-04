import { TableMenuOrigins } from "./tableMenuOrigin.components";
import { tableMenuKinds } from "../document/tableActionOrigins";
import { catalogOwnedPartSource } from "../document/originFork";
import { openedGanttEditor, isGanttEditor } from "./ganttDialogSurface";
import { CATALOG_SKELETON_INERT } from "./skeletonContext";
import { CatalogImageCoordinator } from "./imageCoordinator.components";
import {
  CATALOG_SKELETON_DOT_ATTR,
  CATALOG_SKELETON_LOOK_ATTR,
  CATALOG_SKELETON_LOOK_OF,
} from "../rule/skeletonLook";
import { catalogSkeletonRef, catalogSkeletonText } from "./skeletonAnimation";
import { useCatalogDomInput } from "./domBinding.runtime";

import {
  createElement,
  cloneElement,
  Fragment,
  lazy,
  memo,
  Suspense,
  useCallback,
  useContext,
  useSyncExternalStore,
  type CSSProperties,
  type ElementType,
  type ReactElement,
  type ReactNode,
} from "react";

import { loadColumnFilter, loadedColumnFilter } from "./columnFilterLoader";
import { catalogRacSlotConsumer, racSlotProps } from "./racSlot";
import { RacSlotScope } from "./racSlotScope";
import { catalogHasAuthoredProp } from "./libraryVisual";
import { CATALOG_LOCAL_SLOT_CONTEXTS } from "../racSlotContract";
import { mergeProps } from "react-aria/mergeProps";
import { mergeRefs } from "react-aria/mergeRefs";
import type { Ref } from "react";

import * as RAC from "react-aria-components";
import { COLLECTION_DRAG_DROP_EVENTS } from "../../interactions/concepts/collectionDragDrop";
import { resolveTriggers } from "../../interactions/capabilityRegistry";
import {
  CATALOG_DRAG_TYPE,
  catalogCollectionDragState,
} from "./collectionDragState";
import { catalogGroupItems, catalogItemKey } from "./groupSelection";
import { catalogVirtualGridOptions } from "./virtualGrid";
import { catalogTableRowTracks } from "./tableTracks";

/** A Gantt's row reorder — RAC `useDragAndDrop` on its Table (2026-12-03). */
/** The Table's dialog parts, by the end of their template id. */
const TABLE_DIALOG_PARTS = [...tableMenuKinds, "cell-editor"] as const;
const ColumnFilterOrigin = lazy(loadColumnFilter);
const GanttTaskEditorOrigin = lazy(
  () => import("./ganttTaskEditorOrigin.components"),
);
const GanttRowDragAndDrop = lazy(
  () => import("./ganttRowDragAndDrop.components"),
);
type GanttRuleDrags = Parameters<
  typeof import("./catalogDragAndDrop.components").catalogDragAndDropOptions
>;
/** ADR-284 Phase 5 — `useDragAndDrop` and its drop indicator load with the first list that drags. */
const CatalogDragAndDrop = lazy(
  () => import("./catalogDragAndDrop.components"),
);

/** ADR-310 Phase 8 — RAC's `Virtualizer` loads with the first list that virtual-scrolls. */
const CatalogVirtualizer = lazy(
  () => import("./catalogVirtualizer.components"),
);

/**
 * ADR-310 Phase 8 (Decision 10) — a list whose row display is `virtual` draws inside RAC's
 * `Virtualizer` (only its visible rows in the DOM); until the chunk loads it draws as it is.
 */
function withVirtualizer(
  root: CatalogCompositionRoot,
  record: CatalogConsumerNode,
  element: ReactElement | null,
  showRows:
    | ((owner: string, first: number, last: number, total: number) => void)
    | undefined,
): ReactElement | null {
  if (!element) return element;
  const source = root.runtime.graph.getEntry(record.sourceId as never);
  if (source?.kind !== "node" || source.rowDisplay?.mode !== "virtual")
    return element;
  return createElement(
    Suspense,
    { fallback: element },
    createElement(CatalogVirtualizer, {
      root,
      record,
      readers: {
        typeOf: (node: CatalogConsumerNode) => catalogTypeName(root, node),
        itemsOf: catalogGroupItems,
        gridOptions: catalogVirtualGridOptions,
        deviceColumns: useCatalogTableDeviceColumns,
        rowTracks: catalogTableRowTracks,
      },
      element,
      ...(showRows ? { showRows } : {}),
    }),
  );
}

/**
 * A collection whose rules handle a drag and drop (`onInsert` …) gets `dragAndDropHooks` — the
 * drags carry the bound collection's type (else the node's) and a list accepts its own collection
 * and the ones its drop rules write. A list no rule drops onto but whose collection another
 * list's drop rule writes drags only (the photo grid). Until the chunk loads the list draws
 * without them.
 */
function withDragAndDrop(
  root: CatalogCompositionRoot,
  record: CatalogConsumerNode,
  element: ReactElement | null,
  handlers: Readonly<Record<string, (...args: unknown[]) => void>> | undefined,
  runtime: CatalogDomRuntime | undefined,
): ReactElement | null {
  if (!element) return element;
  // (A Gantt's Table reorders its rows — RAC `useDragAndDrop`, its rules' drags beside it.)
  const gantt =
    runtime && typeof record.props.catalogTimelineSource === "string"
      ? (ruleDrags?: GanttRuleDrags) =>
          createElement(
            Suspense,
            { fallback: element },
            createElement(GanttRowDragAndDrop, {
              root,
              record,
              runtime,
              element,
              typeOf: (node: CatalogConsumerNode) =>
                catalogTypeName(root, node),
              ...(ruleDrags ? { ruleDrags } : {}),
            }),
          )
      : undefined;
  const dnd = Object.fromEntries(
    COLLECTION_DRAG_DROP_EVENTS.flatMap((name) =>
      handlers?.[name] ? [[name, handlers[name]]] : [],
    ),
  );
  // (Only a collection component drags — a Text bound to the same data, a kanban column's count,
  //  takes no `dragAndDropHooks`.)
  if (!resolveTriggers(catalogTypeName(root, record)).includes("onReorder"))
    return gantt ? gantt() : element;
  const state = catalogCollectionDragState(
    root.runtime.graph,
    record,
    Object.keys(dnd),
  );
  if (!state) return gantt ? gantt() : element;
  const { dragType, acceptedTypes, draggable } = state;
  // ADR-310 Phase 6 — the items at drop time: a data row (its source is a repeated item — the
  // first row draws at the template's own record) carries its run's collection type, a fixed item
  // none (사용자 결정 4 · 구간별 끌기 type). A list with no repeated item gives no order.
  const graph = root.runtime.graph;
  const typeOf = (node: CatalogConsumerNode) => catalogTypeName(root, node);
  const runOf = (item: CatalogConsumerNode) => {
    const source = graph.getEntry(item.sourceId as never);
    if (source?.kind !== "node" || !source.repeat) return undefined;
    return source.binding && source.binding.key === undefined
      ? `${CATALOG_DRAG_TYPE}${source.binding.collectionId}`
      : dragType;
  };
  const listed = () =>
    catalogGroupItems(record, (id) => root.domInputs.get(id), typeOf);
  const items = () => {
    const all = listed().map((item) => ({
      key: catalogItemKey(item, typeOf),
      ...(runOf(item) ? { type: runOf(item) } : {}),
    }));
    return all.some((item) => item.type) ? all : [];
  };
  const reorders = !!dnd.onReorder || !!dnd.onMove;
  const own = [
    ...new Set(
      listed().flatMap((item) => {
        const type = runOf(item);
        return type && type !== dragType ? [type] : [];
      }),
    ),
  ];
  // (A list's own runs reorder within it: their types too.)
  const accepted = reorders
    ? [...new Set([...acceptedTypes, ...own])]
    : acceptedTypes;
  if (gantt)
    return gantt([
      dnd,
      dragType,
      (name, event) => dnd[name]?.(event),
      accepted,
      draggable,
      items,
    ]);
  return createElement(
    Suspense,
    { fallback: element },
    createElement(CatalogDragAndDrop, {
      element,
      handlers: dnd,
      dragType,
      acceptedTypes: accepted,
      draggable,
      items,
    }),
  );
}

import {
  type CatalogCompositionRoot,
  type CatalogConsumerNode,
} from "./compositionRoot";

import {
  CATALOG_DELEGATED_DOM,
  CATALOG_LABEL_NODE_FIELDS,
  catalogDomPartParent,
  catalogPartField,
  catalogTypeName,
} from "./delegatedDom";

import {
  catalogShowWhenGate,
  catalogStateChildren,
  catalogValueGate,
} from "./stateFrames";

import { withCatalogStateStyles } from "./stateStyles";

import {
  CatalogInheritedContext,
  catalogHostInherited,
  catalogInheritedFlags,
  catalogInheritedTakes,
  CATALOG_SKELETON_DISABLED_TYPES,
  catalogMergeInherited,
  type CatalogInheritedValues,
} from "./inheritedProps";

import { catalogProviderValues } from "./providerContexts";

import {
  CalendarCellDate,
  CalendarMonthOffset,
  CalendarWeekday,
  CatalogDomNodeProps,
  catalogRowStableElement,
  catalogWindowRowElement,
  catalogWindowRowPending,
  catalogDomStateConditions,
  catalogDomStateStyles,
  catalogDomValueOwners,
  DateSegmentPart,
  NO_CHILDREN,
  renderNode,
  repeatTemplatePart,
  textBindings,
  useCatalogTableDeviceColumns,
  useWatchedChildren,
  withOverride,
  withRuntime,
  type CatalogDomRuntime,
} from "./domBinding.runtime";
import {
  catalogBoundValues,
  catalogRenderValue,
  catalogValueOwner,
} from "./valueBindings";

/** RAC `CalendarHeading` at its month block's offset (RAC writes the month · the day range). */
export function CatalogCalendarHeading({
  node,
  style,
}: {
  node: CatalogConsumerNode;
  style: CSSProperties;
}): ReactElement {
  const offset = useContext(CalendarMonthOffset);
  // Outside a Calendar there is no RAC calendar state (a Gantt's period heading — `projectGanttNav`
  // gives its text; none while the Gantt has no timeline column): the element RAC's
  // `CalendarHeading` renders — its `Heading` with the same class (RAC Calendar's level, 2). RAC's
  // own reads the state and throws without one.
  const calendar = useContext(RAC.CalendarStateContext);
  const range = useContext(RAC.RangeCalendarStateContext);
  // (ADR-334 — a Gantt's period heading takes the Gantt's `title` slot: its live period. Its own
  //  text — the resolver's, the Canvas' — would win over the context, so it is the fallback.)
  const slots = (
    useContext(RAC.HeadingContext) as {
      slots?: Record<string, { children?: unknown }>;
    } | null
  )?.slots;
  const period = node.props.catalogGanttPeriodLabel
    ? slots?.title?.children
    : undefined;
  if (!calendar && !range)
    return createElement(
      RAC.Heading,
      {
        "data-catalog-id": node.id,
        className: "react-aria-CalendarHeading",
        level: 2,
        style,
      } as RAC.HeadingProps,
      typeof period === "string"
        ? period
        : typeof node.props.children === "string"
          ? node.props.children
          : "",
    );
  return createElement(RAC.CalendarHeading, {
    "data-catalog-id": node.id,
    ...(offset ? { offset: { months: offset } } : {}),
    style,
  } as RAC.CalendarHeadingProps);
}

/**
 * RAC `CalendarGrid` at its month block's offset; its cell node is the template RAC draws per date
 * (Decision 13 — RAC makes the dates; a grid without one draws RAC's plain cell).
 */
export function CatalogCalendarGrid({
  node,
  style,
  parts,
}: {
  node: CatalogConsumerNode;
  style: CSSProperties;
  parts: ReactElement[];
}): ReactElement {
  const offset = useContext(CalendarMonthOffset);
  const cell = repeatTemplatePart(parts, "calendarcell");
  const weekday = repeatTemplatePart(parts, "calendarheadercell");
  // (RAC's `table` stays a table: its cells follow its fixed layout — `CalendarCommon.css`; the box's
  //  default `block` is the Canvas leaf's, 2026-11-18.)
  const { display, ...rest } = style;
  const tableStyle = display === "block" ? rest : style;
  const cellOf = (date: RAC.CalendarCellProps["date"]) =>
    cell
      ? createElement(CalendarCellDate.Provider, { value: date }, cell)
      : createElement(RAC.CalendarCell, { date });
  return createElement(RAC.CalendarGrid as ElementType, {
    "data-catalog-id": node.id,
    ...(offset ? { offset: { months: offset } } : {}),
    style: tableStyle,
    // (With a weekday template: RAC's header · body around the templates — the same DOM as RAC's
    // own function form.)
    children: weekday
      ? [
          createElement(RAC.CalendarGridHeader as ElementType, {
            key: "header",
            children: (day: string) =>
              createElement(CalendarWeekday.Provider, { value: day }, weekday),
          }),
          createElement(RAC.CalendarGridBody as ElementType, {
            key: "body",
            children: cellOf,
          }),
        ]
      : cellOf,
  });
}

/** RAC `CalendarHeaderCell` for the weekday its grid draws it for (RAC's day name, or its children). */
export function CatalogCalendarHeaderCell({
  node,
  style,
  cellChildren,
}: {
  node: CatalogConsumerNode;
  style: CSSProperties;
  cellChildren: ReactElement[];
}): ReactElement | null {
  const day = useContext(CalendarWeekday);
  if (day === null) return null;
  return createElement(
    RAC.CalendarHeaderCell as ElementType,
    { "data-catalog-id": node.id, style },
    ...(cellChildren.length ? cellChildren : [day]),
  );
}

/** RAC `DateSegment` for the segment its DateInput draws it for. */
export function CatalogDateSegment({
  node,
  style,
}: {
  node: CatalogConsumerNode;
  style: CSSProperties;
}): ReactElement | null {
  const segment = useContext(DateSegmentPart);
  if (!segment) return null;
  return createElement(RAC.DateSegment as ElementType, {
    "data-catalog-id": node.id,
    segment,
    style,
  });
}

/** RAC `CalendarCell` for the date its grid draws it for; its children (if any) in RAC's frame. */
export function CatalogCalendarCell({
  node,
  style,
  cellChildren,
}: {
  node: CatalogConsumerNode;
  style: CSSProperties;
  cellChildren: ReactElement[];
}): ReactElement | null {
  const date = useContext(CalendarCellDate);
  // (Outside a grid's date — a cell drawn on its own — RAC has no date to show.)
  if (!date) return null;
  return createElement(RAC.CalendarCell, {
    "data-catalog-id": node.id,
    date,
    style,
    ...(cellChildren.length
      ? { children: catalogStateChildren(node.id, () => cellChildren) }
      : {}),
  } as RAC.CalendarCellProps);
}

/**
 * RAC `Autocomplete` with the reference's filter (`useFilter({sensitivity: "base"}).contains`); a
 * server-filtered one (its list's endpoint reads `{{ filterText }}`) has none — the reference's
 * async example: the list shows what the server gave for the text.
 */
export function CatalogAutocomplete({
  serverFiltered,
  ...props
}: Omit<RAC.AutocompleteProps<object>, "filter"> & {
  serverFiltered?: boolean;
}): ReactElement {
  const { contains } = RAC.useFilter({ sensitivity: "base" });
  return createElement(
    RAC.Autocomplete,
    serverFiltered ? props : { ...props, filter: contains },
  );
}

/**
 * One node's binding, subscribed to that node's `subscribeDom` delta through
 * `useSyncExternalStore`: React re-reads the record when it registers the subscription, so an
 * edit that lands between this render and the subscription is not lost. A leaf edit re-renders
 * only the edited node: `memo` stops the parent re-render at children whose props are unchanged,
 * and structure changes arrive as the parent's own delta (its `children` list) and reconcile by
 * key. A text node under a Slot also reads the Slot's text metric (`catalogTextMetrics`), so it
 * subscribes to that parent too.
 */
export const CatalogDomNode = memo(function CatalogDomNode({
  root,
  id,
  context,
  windowRow,
  rowShape,
  nestedRows,
}: CatalogDomNodeProps): ReactElement | null {
  const read = useCallback(() => root.domInputs.get(id), [root, id]);
  // ADR-281 Decision 3 — what this node's ancestors pass down (a host merges its own on top).
  const outerInherited = useContext(CatalogInheritedContext);
  const node = useSyncExternalStore(
    useCallback(
      (notify: () => void) => root.subscribeDom(id, notify),
      [root, id],
    ),
    read,
    read,
  );
  const runtime = context.runtime;
  const readRevision = useCallback(
    () => runtime?.revisionOf(id) ?? 0,
    [runtime, id],
  );
  useSyncExternalStore(
    useCallback(
      (notify: () => void) =>
        runtime ? runtime.subscribe(id, notify) : () => {},
      [runtime, id],
    ),
    readRevision,
    readRevision,
  );
  const parentInput = node ? root.domInputs.get(node.parentId) : undefined;
  // A field's part keeps its field through a layout frame (ADR-256 G2 — `catalogDomPartParent`).
  const partParent =
    (parentInput?.bindingId === "frame" ||
      parentInput?.bindingId === "fieldlabel") &&
    node
      ? catalogDomPartParent(root, node)
      : parentInput;
  // A text leaf in a slot reads the slot's values; a field's Label node shows what its field
  // appends to it (the necessity indicator of the field's `isRequired` — ADR-253).
  const watchedParentId =
    node &&
    textBindings.has(node.bindingId ?? "") &&
    parentInput?.bindingId === "slot"
      ? node.parentId
      : node &&
          ((node.bindingId === "label" &&
            CATALOG_LABEL_NODE_FIELDS[partParent?.bindingId ?? ""] !==
              undefined) ||
            // A TextArea's Input node is its `<textarea rows>` (the field's `rows`).
            (partParent?.bindingId === "textarea" && node.ruleId === "Input"))
        ? partParent!.id
        : // A Button inside a field's control wrapper is drawn by the field's state (disabled).
          node?.bindingId === "button" &&
            partParent?.bindingId === "group" &&
            catalogPartField(root, node) !== partParent
          ? catalogPartField(root, node)?.id
          : // (A Select's · a Cascader's trigger Button is the field's direct child.)
            node?.bindingId === "button" &&
              (partParent?.bindingId === "select" ||
                partParent?.bindingId === "cascader")
            ? partParent!.id
            : undefined;
  const watchedParent = useCatalogDomInput(root, watchedParentId);
  const watches =
    node && CATALOG_DELEGATED_DOM[node.bindingId ?? ""]?.watchesChildren;
  useWatchedChildren(
    root,
    runtime,
    !node || !watches
      ? NO_CHILDREN
      : watches === true
        ? node.children
        : watches(node, root),
  );
  // ADR-257 Phase 4: a TableBody orders its Rows by its Table's Preview sort (runtime props).
  // ADR-315 Phase 2: a Column draws its place in its Table's sort of several columns — the same
  // Table record's runtime props (`_sortEntries`). One watcher for both: a hook of its own for the
  // Column was one more store subscription in every record's component (+9 MB at 10,000 rows —
  // production heap 154 → 163 MB, 2026-11-20 A/B).
  const sortTableId =
    node?.ruleId === "TableBody"
      ? node.parentId
      : node?.ruleId === "Column" && parentInput?.ruleId === "TableHeader"
        ? parentInput.parentId
        : undefined;
  useWatchedChildren(root, runtime, sortTableId ? [sortTableId] : NO_CHILDREN);
  // A Column's row-header default reads its sibling columns (`columnIsRowHeader` — RAC throws
  // when an edit to another column leaves the table without one, ADR-256 Phase 5 Round 12).
  const columnHeaderId = node?.ruleId === "Column" ? node.parentId : undefined;
  const readColumns = useCallback(
    () =>
      (columnHeaderId && root.domInputs.get(columnHeaderId)?.children) ||
      NO_CHILDREN,
    [root, columnHeaderId],
  );
  useWatchedChildren(
    root,
    runtime,
    useSyncExternalStore(
      useCallback(
        (notify: () => void) =>
          columnHeaderId ? root.subscribeDom(columnHeaderId, notify) : () => {},
        [root, columnHeaderId],
      ),
      readColumns,
      readColumns,
    ),
  );
  // A removed node disappears through its parent's children delta; until then it renders nothing.
  // (A windowed Table's row without a record is its empty row — `CatalogWindowRows`.)
  if (!node)
    return windowRow !== undefined && rowShape
      ? catalogWindowRowPending(windowRow, rowShape, nestedRows)
      : null;
  context.onNodeRender?.(id);
  const override = runtime?.overrideOf(id);
  const { rendered: overridden, styleOverride } = withOverride(node, override);
  // ADR-281 Decision 3 — the flags a page root · frame passes down (ORed into the receiver's props).
  const inheritedProps = catalogInheritedFlags(
    overridden.props,
    catalogInheritedTakes(catalogTypeName(root, overridden), outerInherited),
    outerInherited,
  );
  const shown =
    inheritedProps === overridden.props
      ? overridden
      : ({
          ...overridden,
          props: inheritedProps,
        } as CatalogConsumerNode);
  const draw = (record: CatalogConsumerNode) => {
    // RAC Table builds its collection in a synthetic DOM. Its dialogs are document children
    // of the table, but their portals must mount beside the completed RAC collection.
    if (record.ruleId === "Table") {
      const bodies = record.children.filter((id) => {
        const type = root.domInputs.get(id)?.ruleId;
        return type === "Modal" || type === "Popover";
      });
      if (bodies.length) {
        const table = drawElement({
          ...record,
          children: record.children.filter((id) => !bodies.includes(id)),
        });
        const menus = Object.fromEntries(
          bodies.flatMap((id) => {
            const source = catalogOwnedPartSource(
              root.runtime.graph,
              root.domInputs.get(id)!.sourceId,
            );
            const kind = TABLE_DIALOG_PARTS.find((name) =>
              source.endsWith("__" + name),
            );
            return kind ? [[kind, id]] : [];
          }),
        );
        return createElement(
          Fragment,
          null,
          Object.keys(menus).length
            ? createElement(
                TableMenuOrigins.Provider,
                {
                  value: {
                    root,
                    ids: menus,
                    render: (id, scope) =>
                      createElement(CatalogDomNode, {
                        root,
                        id,
                        context: { ...context, ...scope },
                      }),
                  },
                },
                table,
              )
            : table,
          ...bodies
            .filter((id) => !Object.values(menus).includes(id))
            .map((id) =>
              createElement(CatalogDomNode, { key: id, root, id, context }),
            ),
        );
      }
    }
    if (
      runtime &&
      (record.props.isOpen ?? record.props.defaultOpen) &&
      isGanttEditor(root, record)
    ) {
      return createElement(
        Suspense,
        { fallback: null },
        createElement(openedGanttEditor ?? GanttTaskEditorOrigin, {
          root,
          node: record,
          runtime,
          draw: (scoped) => drawElement(record, { ...context, ...scoped }),
        }),
      );
    }
    if (
      runtime &&
      record.ruleId === "Popover" &&
      (record.props.isOpen ?? record.props.defaultOpen) &&
      record.props.catalogColumnFilter === true
    ) {
      return createElement(
        Suspense,
        { fallback: null },
        createElement(loadedColumnFilter() ?? ColumnFilterOrigin, {
          key: String(record.props.catalogDialogTarget),
          root,
          node: record,
          runtime,
          draw: (scope) => drawElement(record, { ...context, ...scope }),
        }),
      );
    }
    const element = imageCoordinated(record, drawElement(record));
    const controlled = element && context.controlPart?.(record, element);
    return controlled === undefined ? element : controlled;
  };
  // S2 `CardView.tsx`: its GridList inside an `ImageCoordinator` (부록 D.2, 2026-11-24) — around the
  // finished element, so the rules' handlers · HTML id · state styles still reach the GridList.
  const imageCoordinated = (
    record: CatalogConsumerNode,
    element: ReactElement | null,
  ) =>
    element && catalogTypeName(root, record) === "CardView"
      ? createElement(
          CatalogImageCoordinator,
          { key: element.key ?? record.id },
          element,
        )
      : element;
  const drawElement = (record: CatalogConsumerNode, scopedContext = context) =>
    (windowRow === undefined || !rowShape
      ? catalogRowStableElement
      : (row: CatalogConsumerNode, element: ReactElement | null) =>
          catalogWindowRowElement(root, row, element, rowShape, nestedRows))(
      record,
      withVirtualizer(
        root,
        record,
        withDragAndDrop(
          root,
          record,
          withRuntime(
            withCatalogStateStyles(
              // (ADR-314: on the node's own element — inside a value gate · slot scope, which are
              //  components that would not pass the marks on.)
              catalogSkeletonMarked(
                root,
                record,
                renderNode(
                  root,
                  record,
                  scopedContext,
                  parentInput,
                  partParent,
                  watchedParent,
                  styleOverride,
                ),
              ),
              catalogDomStateStyles(record),
            ),
            runtime?.handlersOf(id),
          ),
          runtime?.handlersOf(id),
          runtime,
        ),
        runtime?.showRows
          ? (owner: string, first: number, last: number, total: number) =>
              runtime.showRows!(owner, first, last, total)
          : undefined,
      ),
    );
  const drawWithSlot = (record: CatalogConsumerNode): ReactElement | null => {
    const consumer = catalogRacSlotConsumer(catalogTypeName(root, record));
    if (!consumer) return draw(record);
    return createElement(RacSlotScope, {
      context: consumer,
      authored: record.props.slot,
      render: (resolution, inherited) => {
        const inheritedProps = Object.fromEntries(
          Object.entries(inherited ?? {}).filter(
            ([key]) =>
              key !== "slot" &&
              key !== "children" &&
              key !== "ref" &&
              key !== "style" &&
              key !== "className" &&
              // (A picker's · trigger's PopoverContext `placement` stays RAC's: the Popover binding
              // reads the record's own value as "the author chose none" and then places it from
              // the S2 owner's `direction` · `align` — Why (2026-11-09): merged here, Select ·
              // ComboBox · MenuTrigger menus always opened `bottom start` in Preview.)
              key !== "placement" &&
              !key.startsWith("on") &&
              !catalogHasAuthoredProp(root, record, key) &&
              !(key in (runtime?.overrideOf(id) ?? {})),
          ),
        );
        const element = draw({
          ...record,
          domSlot: racSlotProps(resolution),
          props: {
            ...record.props,
            ...inheritedProps,
          } as CatalogConsumerNode["props"],
        });
        // Local DOM controllers consume their context here. Public local components read it
        // before their own defaults, and native RAC components consume their real context.
        if (
          element &&
          inherited &&
          (CATALOG_LOCAL_SLOT_CONTEXTS as readonly string[]).includes(
            consumer,
          ) &&
          !["Badge", "Avatar", "StatusLight", "ProgressCircle"].includes(
            consumer,
          )
        ) {
          const own = element.props as Record<string, unknown>;
          // S2 `Image`: the context's picture props (`alt` · `src`) are the inner `img`'s (they
          // reach it as the record's props above); the box takes the rest (ref · class · slot).
          const { alt: _alt, src: _src, ...box } = inherited;
          const given = consumer === "Image" ? box : inherited;
          return cloneElement(
            element as ReactElement<Record<string, unknown>>,
            {
              ...mergeProps(given, own),
              style: {
                ...(given.style as CSSProperties),
                ...(own.style as CSSProperties),
              },
              ref: mergeRefs(
                given.ref as Ref<HTMLElement>,
                own.ref as Ref<HTMLElement>,
              ),
            },
          );
        }
        return element;
      },
    });
  };
  // ADR-256 Decision 12: a node bound to its owner's value draws RAC's render props value (the
  // owner's frame); the record holds the record's value where no frame passes it.
  const template = shown.valueTemplate;
  const element = template
    ? catalogValueGate(
        id,
        catalogDomValueOwners(root, shown, template),
        (read) =>
          drawWithSlot({
            ...shown,
            ...catalogBoundValues(shown, template, (key) => {
              const frame = read(key);
              if (frame.found) return { linked: true, value: frame.value };
              const owner = catalogValueOwner(
                shown,
                key,
                (ownerId) => root.domInputs.get(ownerId),
                (entry) => catalogTypeName(root, entry),
              );
              return owner
                ? { linked: true, value: catalogRenderValue(owner, key) }
                : { linked: false, value: undefined };
            }),
          }),
      )
    : drawWithSlot(shown);
  // ADR-256 Decision 7: a node is there only in the states its `showWhen` names — its owners'
  // RAC state where they pass it down (`stateFrames.tsx`), else their records.
  const inherited = catalogHostInherited(
    catalogTypeName(root, shown),
    shown.props,
  );
  // (S2 `Provider` `locale` sets its element's `lang` — a frame of another language is read,
  //  shaped and given its fonts in that language, not only formatted by RAC. 2026-11-24 S2 대조.)
  const spoken =
    inherited?.locale && element
      ? cloneElement(element as ReactElement<Record<string, unknown>>, {
          lang: inherited.locale,
        })
      : element;
  const gated =
    shown.showWhen && spoken
      ? catalogShowWhenGate(id, catalogDomStateConditions(root, shown), spoken)
      : spoken;
  return gated && inherited
    ? catalogInheritanceProvider(
        catalogMergeInherited(outerInherited, inherited),
        gated,
      )
    : gated;
});

/**
 * ADR-314 Phase 2 — S2 `SkeletonContext` on the DOM: a participant inside a loading Skeleton carries
 * `data-skeleton` and S2's `inert` where S2 sets it (Text · Link · the wrapped Icon · Badge · Meter
 * track · Card). The record's derived `isSkeleton` is the Canvas's same reading (`skeletonContext.ts`).
 * Phase 3 — its loading look (`rule/skeletonLook.ts`, the generated `CatalogSkeleton.css`): a text
 * participant's words in S2's `SkeletonText` span (line boxes), a wrapped one marked on itself, a
 * StatusLight's dot · words — each look element running the shared animation (`skeletonAnimation.ts`).
 */
function catalogSkeletonMarked(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  element: ReactElement | null,
): ReactElement | null {
  if (!element || node.derivedProps?.isSkeleton !== true) return element;
  const type = catalogTypeName(root, node);
  const look = CATALOG_SKELETON_LOOK_OF[type];
  const props = element.props as { children?: ReactNode; ref?: Ref<Element> };
  // (A text participant whose element holds its words — a Meter's value, a StatusLight's label —
  //  gets the span here; the Text binding wraps its own words, `domBinding.runtime.ts` `text`.)
  const words =
    (look === "text" || look === "statusLight") &&
    (typeof props.children === "string" || typeof props.children === "number");
  return cloneElement(
    element,
    {
      "data-skeleton": "true",
      ...(CATALOG_SKELETON_INERT.has(type) ? { inert: true } : {}),
      ...(look === "box" || look === "icon"
        ? {
            [CATALOG_SKELETON_LOOK_ATTR]: look,
            ref: catalogSkeletonRef(props.ref),
          }
        : {}),
      ...(look === "statusLight"
        ? { [CATALOG_SKELETON_DOT_ATTR]: "true" }
        : {}),
    } as Record<string, unknown>,
    ...(words ? [catalogSkeletonText(props.children)] : []),
  );
}

/**
 * ADR-281 Decision 3 — a page root's · frame's descendants under RAC's own context: `Provider`
 * fills the contexts that take each inherited flag (`providerContexts.ts`), `I18nProvider` the
 * locale; RAC's rules decide inside (a component's own value and an inner context win).
 */
function catalogInheritanceProvider(
  values: CatalogInheritedValues,
  element: ReactElement,
): ReactElement {
  let inner = element;
  if (values.locale)
    inner = createElement(
      RAC.I18nProvider as ElementType,
      { locale: values.locale },
      inner,
    );
  const provided = catalogProviderValues(
    values,
    CATALOG_SKELETON_DISABLED_TYPES,
  );
  if (provided.length)
    inner = createElement(
      RAC.Provider as ElementType,
      { values: provided },
      inner,
    );
  return createElement(
    CatalogInheritedContext.Provider,
    { value: values },
    inner,
  );
}
