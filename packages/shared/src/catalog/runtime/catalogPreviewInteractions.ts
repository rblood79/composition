import {
  executeBusinessAction,
  resolveBusinessActionFields,
} from "../../collections/businessAction";
import { businessActionWords } from "../../collections/businessActionText";
import { catalogSiteLanguage } from "../document/templateLocalizedProps";
import type { CollectionEntry } from "../document/types";
import { scheduleToday } from "../../collections/scheduleTimeZone";
import type { CatalogListPage } from "./listPage";
import {
  catalogResizableHandleStateProps,
  RESIZABLE_HANDLE_TYPE,
} from "./resizablePanels";
import { catalogChartItems } from "./chartItems";
import { eventCalendarSelectedView } from "./eventCalendarSource";
import {
  CATALOG_EVENT_CALENDAR_VIEWS,
  eventCalendarViewParts,
} from "./eventCalendar";
import type { CatalogCellWrite } from "./tableCellSelection";
import {
  CASCADER_TYPE,
  cascaderTableOf,
  cascaderValueRefusal,
} from "./cascader";
import type { CatalogFilterBarAccess } from "./filterBarAccess";
import type { CatalogCascaderLevels } from "./cascaderLevels";
import type { CatalogTableCellsWrite } from "./catalogTableController";
import {
  buildInteractionIndex,
  createElementHandlers,
  type InteractionIndex,
} from "../../interactions/bindings";
import {
  catalogFinalOutcome,
  executeInteractionRule,
  type DispatchContext,
  type DispatchDeps,
} from "../../interactions/dispatcher";
import { type RuleItemReferences } from "../../interactions/valueRef";
import { type InteractionRule } from "../../interactions/interactionRule.types";
import type { CatalogToastOptions } from "../../interactions/interactionRule.types";
import {
  composeEventHandlers,
  normalizeImplicitStateValue,
  resolveImplicitStateSources,
} from "../../state/implicitState";
import type { VariableDefType } from "../../state/variable.types";
import { definitionTypeName } from "../commands/context";
import type { CatalogGraph } from "../document/graph";
import type {
  DefinitionId,
  EntryId,
  InteractionEntry,
} from "../document/types";
import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";
import {
  catalogOriginRootOf,
  resolveCapabilityTarget,
} from "./capabilityTarget";
import type { CatalogDomRuntime } from "./domBinding";
import type {
  CatalogColumnFilterView,
  CatalogColumnMenuItem,
  CatalogColumnMenuItemId,
} from "./tableColumnMenu";
import {
  catalogTimelineDay,
  TABLE_TIMELINE_SCALES,
  type CatalogTableColumnFilter,
} from "./tableState";
import { catalogTableSortOf, type CatalogTableSort } from "./tableSort";
import {
  catalogCollectionItemKeys,
  catalogTypeName,
} from "./delegatedDom.runtime";
import {
  catalogOpenOwnerOf,
  catalogRuntimeStateOf,
  catalogSelectValue,
  CATALOG_OPEN_BODY_TYPES,
} from "./runtimeStateProps";
import {
  catalogAccordionOf,
  catalogActionButtonGroupOf,
  catalogSliderRange,
  catalogToggleGroupOf,
} from "./presence";
import { catalogRatingValue } from "./rating";
import { catalogChooserTableOf } from "./columnChooser";
import { catalogLayoutStateKey } from "./pageLayout";
import {
  catalogGroupItems,
  catalogGroupSelectionProps,
  catalogGroupSelectsMany,
  catalogItemKey,
  catalogSelectionGroupOf,
} from "./groupSelection";
import { catalogInteractionAppliesTo } from "../resolution/effectiveInteractions";
import {
  catalogAncestorInherited,
  catalogInheritedTakes,
} from "./inheritedProps";
import {
  componentEventKeyOf,
  emitDefinitionOf,
  receivingInstanceOf,
} from "../document/componentEvents";
import { componentBoundariesOf } from "./componentBoundaries";

/**
 * The records an interaction's owner is drawn as (every row of a bound row template too). An
 * origin's rule leaves out the records whose instance turned it off or replaced it (ADR-281
 * Decision 4 — `effectiveInteractionsOf`, the panel's answer too).
 */
function recordsOfOwner(
  graph: CatalogGraph,
  root: CatalogCompositionRoot,
  entry: InteractionEntry,
): readonly string[] {
  const templatePath = entry.address?.templatePath;
  const sourceId = entry.address
    ? templatePath?.[templatePath.length - 1]
    : entry.ownerId;
  if (!sourceId) return [];
  return root.recordsOfSource(sourceId).filter((id) => {
    const record = root.domInputs.get(id);
    return (
      !!record &&
      catalogInteractionAppliesTo(
        (key) => graph.getEntry(key as never),
        entry,
        record,
      )
    );
  });
}

/**
 * The shared rule shape of one catalog interaction on one record. `navigate` goes by the page's
 * route (the dispatcher's vocabulary); a capability targets the record its target reference names
 * from this record (`resolveCapabilityTarget` — unresolved: no rule).
 * `callEndpoint` sends its body to the project's endpoint (ADR-281 Decision 5 — the id without its
 * `data:endpoint:` prefix, as the data services key it).
 */
function ruleOf(
  graph: CatalogGraph,
  root: CatalogCompositionRoot,
  entry: InteractionEntry,
  elementId: string,
): InteractionRule | undefined {
  // ADR-284 Decision 8 — the Do list in order; a Do that does not resolve here (a page gone · a
  // target this record does not reach) drops the rule: running the rest would skip a step.
  const actions: InteractionRule["actions"][number][] = [];
  for (const action of entry.actions) {
    const converted = actionOf(graph, root, entry, action, elementId);
    if (!converted) return undefined;
    actions.push(converted);
  }
  if (!actions.length) return undefined;
  return {
    id: entry.id,
    type: "interaction",
    elementId,
    trigger: entry.trigger,
    actions,
  };
}

function actionOf(
  graph: CatalogGraph,
  root: CatalogCompositionRoot,
  entry: InteractionEntry,
  action: InteractionEntry["actions"][number],
  elementId: string,
): InteractionRule["actions"][number] | undefined {
  switch (action.opcode) {
    case "navigate": {
      const page = graph.getEntry(action.pageId);
      return page?.kind === "page"
        ? { kind: "navigate", params: { path: page.route } }
        : undefined;
    }
    case "toast": {
      // S2 `onAction` — its Dos convert as the rule's do: one that does not resolve here drops the
      // rule (the button would run a list with a step missing).
      const onAction: InteractionRule["actions"][number][] = [];
      for (const nested of action.onAction ?? []) {
        const converted = actionOf(graph, root, entry, nested, elementId);
        if (!converted) return undefined;
        onAction.push(converted);
      }
      return {
        kind: "toast",
        params: {
          message: action.message,
          ...(action.variant ? { variant: action.variant } : {}),
          ...(action.timeout ? { timeout: action.timeout } : {}),
          ...(action.actionLabel ? { actionLabel: action.actionLabel } : {}),
          ...(action.shouldCloseOnAction ? { shouldCloseOnAction: true } : {}),
        },
        ...(onAction.length ? { onAction } : {}),
      };
    }
    case "capability": {
      // ADR-283 Decision 2: the target as the record that fired sees it (same row · instance).
      const resolved = resolveCapabilityTarget(
        root,
        elementId,
        action.target,
        catalogOriginRootOf(graph, entry.ownerId),
      );
      const target = "recordId" in resolved ? resolved.recordId : undefined;
      return target
        ? {
            kind: "capability",
            targetId: target,
            capability: action.capabilityId,
            ...(action.value !== undefined
              ? { params: { value: action.value } }
              : {}),
          }
        : undefined;
    }
    case "invokeCollectionAction":
      return {
        kind: "invokeCollectionAction",
        collectionId: action.collectionId,
        actionId: action.actionId,
        value: action.value,
      };
    case "callEndpoint":
      return {
        kind: "callEndpoint",
        endpointId: action.endpointId.slice("data:endpoint:".length),
        ...(action.body !== undefined ? { body: action.body } : {}),
      };
    case "append":
      return {
        kind: "append",
        collectionId: action.collectionId.slice("data:collection:".length),
        ...(action.value !== undefined ? { value: action.value } : {}),
        ...(action.parentKey !== undefined
          ? { parentKey: action.parentKey }
          : {}),
      };
    case "update":
      return {
        kind: "update",
        collectionId: action.collectionId.slice("data:collection:".length),
        ...(action.key !== undefined ? { key: action.key } : {}),
        ...(action.value !== undefined ? { value: action.value } : {}),
        ...(action.field !== undefined
          ? { field: action.field.slice("data:field:".length) }
          : {}),
      };
    case "reload":
    case "loadMore":
      return {
        kind: action.opcode,
        collectionId: action.collectionId.slice("data:collection:".length),
      };
    case "saveChanges":
      return {
        kind: "saveChanges",
        collectionId: action.collectionId.slice("data:collection:".length),
        ...(action.scope ? { scope: action.scope } : {}),
      };
    case "discardChanges":
      return {
        kind: "discardChanges",
        collectionId: action.collectionId.slice("data:collection:".length),
        ...(action.keys !== undefined ? { keys: action.keys } : {}),
        ...(action.scope ? { scope: action.scope } : {}),
      };
    case "setFilterText":
      return {
        kind: "setFilterText",
        collectionId: action.collectionId.slice("data:collection:".length),
        ...(action.value !== undefined ? { value: action.value } : {}),
      };
    case "remove":
      return {
        kind: "remove",
        collectionId: action.collectionId.slice("data:collection:".length),
        ...(action.keys !== undefined ? { keys: action.keys } : {}),
      };
    case "insert":
    case "insertBefore":
    case "insertAfter":
    case "prepend":
    case "move":
    case "moveBefore":
    case "moveAfter":
    case "removeSelectedItems": {
      // (`useListData`'s positions — the rule's fields as they are, the collection without its prefix.)
      const { opcode, collectionId, ...fields } = action;
      return {
        kind: opcode,
        collectionId: collectionId.slice("data:collection:".length),
        ...fields,
      };
    }
    case "setState":
      return {
        kind: "setState",
        variableId: action.variableId,
        op: action.op,
        ...(action.value !== undefined ? { value: action.value } : {}),
      };
    case "emit": {
      // ADR-294: the component the event belongs to — the receiving instance is found from the
      // firing record when it runs (`componentBoundariesOf`).
      const definitionId = emitDefinitionOf(
        entry,
        (id) => graph.getEntry(id as never),
        (id) => graph.ownerOf(id),
      );
      return definitionId
        ? {
            kind: "emit",
            propertyKey: action.propertyKey,
            ...(action.value !== undefined ? { value: action.value } : {}),
            elementId,
            definitionId,
          }
        : undefined;
    }
    default:
      return undefined;
  }
}

/** Every interaction of the graph as shared rules keyed by record. */
export type { CatalogListPage } from "./listPage";
export function catalogPreviewRules(
  graph: CatalogGraph,
  root: CatalogCompositionRoot,
): InteractionRule[] {
  const project = graph.getEntry(graph.projectId);
  if (project?.kind !== "project") return [];
  const rules: InteractionRule[] = [];
  for (const id of project.interactionIds) {
    const entry = graph.getEntry(id);
    if (entry?.kind !== "interaction") continue;
    for (const record of recordsOfOwner(graph, root, entry)) {
      const rule = ruleOf(graph, root, entry, record);
      if (rule) rules.push(rule);
    }
  }
  return rules;
}

/**
 * ADR-294 — the rules that receive a component's events, by the drawn instance (`occurrence`) and
 * the event key. A `property:<key>` rule is not a RAC handler: it is registered on the boundary of
 * its record that draws the receiving instance (the owner, or the addressed nested instance).
 */
export type CatalogEventReceivers = ReadonlyMap<
  string,
  ReadonlyMap<string, readonly InteractionRule[]>
>;
export function catalogEventReceivers(
  graph: CatalogGraph,
  root: CatalogCompositionRoot,
  rules: readonly InteractionRule[],
): CatalogEventReceivers {
  const receivers = new Map<string, Map<string, InteractionRule[]>>();
  for (const rule of rules) {
    const key = componentEventKeyOf(rule.trigger);
    if (key === undefined) continue;
    const entry = graph.getEntry(rule.id as never);
    if (entry?.kind !== "interaction") continue;
    const instance = receivingInstanceOf(entry, (id) =>
      graph.getEntry(id as never),
    );
    const boundary = componentBoundariesOf(
      graph,
      root.domInputs,
      rule.elementId,
    ).find((item) => item.instanceId === instance?.id);
    if (!boundary) continue;
    const byKey = receivers.get(boundary.occurrence) ?? new Map();
    byKey.set(key, [...(byKey.get(key) ?? []), rule]);
    receivers.set(boundary.occurrence, byKey);
  }
  return receivers;
}

/** A named RAC state observed on a record: its variable, the RAC event and the value kind. */
interface CatalogStateMirror {
  variableId: string;
  event: string;
  /** The state prop it follows (a capability writing it moves the variable too). */
  prop: string;
  type: VariableDefType;
}

/**
 * The named RAC states a record's node has (the old implicit state): each follows the RAC event
 * its component fires for that state prop — observed only, never a controlled prop (D1).
 */
function mirrorsOf(
  graph: CatalogGraph,
  root: CatalogCompositionRoot,
  recordId: string,
): CatalogStateMirror[] {
  const record = root.domInputs.get(recordId);
  if (!record) return [];
  let type: string;
  try {
    type = definitionTypeName(graph, record.definitionId as DefinitionId);
  } catch {
    return [];
  }
  const sources = resolveImplicitStateSources(type);
  if (!sources.length) return [];
  const mirrors: CatalogStateMirror[] = [];
  for (const sourceId of [
    record.sourceId,
    ...(record.collapsedSourceIds ?? []),
  ])
    for (const referrerId of graph.referrersOf(sourceId)) {
      const entry = graph.getEntry(referrerId);
      if (entry?.kind !== "stateVariable" || entry.source?.nodeId !== sourceId)
        continue;
      const prop = entry.source.prop;
      const source = sources.find((item) => item.prop === prop);
      if (source)
        mirrors.push({
          variableId: entry.id,
          event: source.event,
          prop,
          type: source.type,
        });
    }
  return mirrors;
}

/**
 * A capability's patch over the previous override. The dispatcher's `style` patch already holds
 * the whole style (the current one with the key set or removed), so it replaces it.
 */
function mergePatch(
  previous: Readonly<Record<string, unknown>> | undefined,
  patch: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  return { ...previous, ...patch };
}

export interface CatalogPreviewInteractionsOptions {
  readonly schedule?: CatalogDomRuntime["schedule"];
  graph: () => CatalogGraph | undefined;
  root: () => CatalogCompositionRoot | undefined;
  /** The session's updates: the rules are rebuilt after each. */
  subscribe: (listener: () => void) => () => void;
  /** The keys a collection's load returned (`useAsyncList` load `selectedKeys` — `selectLoaded`). */
  subscribeLoadedSelection?: (
    listener: (
      collectionId: string,
      keys: readonly string[] | "all",
      join: boolean,
    ) => void,
  ) => () => void;
  navigate: (pageId: EntryId<"page">) => void;
  /** Go to a path (routes with `:param`, the 404 fallback); absent = exact routes via `navigate`. */
  navigateTo?: (path: string) => void;
  /** S2 `ToastQueue.<variant>(message, {timeout})` — a failure the session reports is `negative`. */
  showToast: (message: string, options?: CatalogToastOptions) => void;
  /** Variable writes (`setState`); absent = the rule reports that it cannot run. */
  writeState?: DispatchDeps["writeState"];
  /** A variable's current value (`!var.<id>` in a rule value). */
  readState?: DispatchDeps["readState"];
  readParams?: DispatchDeps["readParams"];
  /** `useListData.getItem` for keys in a collection (`!item.<arg>` — the session's items). */
  itemsByKeys?: (
    collectionId: string,
    keys: readonly string[] | "all",
  ) => readonly unknown[];
  /** ADR-338 — a collection's reference fields, as an item's path reads past them. */
  itemReferences?: (collectionId: string) => RuleItemReferences | undefined;
  /** The record drawing `ownerId` on `recordId`'s chain: an element variable's value key. */
  ownerRecord?: (recordId: string, ownerId: string) => string | undefined;
  /** A rule that could not run (the old Preview's warning — never a silent no-op). */
  report?: (rule: InteractionRule, reason: string) => void;
  /** ADR-257 Phase 4 — a Table's sort set by RAC (`sortDescriptor` runtime prop): the session's. */
  sortTable?: (tableId: string, sort: CatalogTableSort | undefined) => void;
  /** ADR-315 Phase 2 — a Table's header press (the Column's RAC key · Shift held): the session's. */
  pressTableSort?: (tableId: string, column: string, add: boolean) => void;
  /** ADR-315 Phase 5 — the group rows RAC opened · closed (their row keys): the session's. */
  expandTableRows?: (tableId: string, keys: readonly string[]) => void;
  /** ADR-315 Phase 5 증분 5f — a viewer's row menu pin (`CatalogDomRuntime.pinTableRow`). */
  pinTableRow?: (
    tableId: string,
    rowKey: string,
    side: "top" | "bottom" | "none",
  ) => void;
  /** S2 체크리스트 §9.3 — an S2 `EditableCell`'s save (`CatalogDomRuntime.editTableRow`). */
  editTableRow?: (
    rowId: string,
    values: Readonly<Record<string, unknown>>,
  ) => number | undefined;
  /** ADR-317 Phase 4 — the session's last edit number (`CatalogPreviewSession.editSeq`). */
  editSeq?: () => number;
  /** ADR-325 — a save sent: its edits' changes wait for its answer (`CatalogPreviewSession.beginSave`). */
  beginSave?: (seqs: readonly number[]) => ((ok: boolean) => void) | undefined;
  /** ADR-352 Phase 3 — a 「Sync Group」 member's place and source (`CatalogDomRuntime.syncScopeOf`). */
  syncScopeOf?: CatalogDomRuntime["syncScopeOf"];
  /** ADR-315 Phase 6 — a cell range as tab-separated text (`CatalogDomRuntime.tableCellText`). */
  tableCellText?: (
    tableId: string,
    rows: readonly string[],
    columns: readonly string[],
  ) => string;
  /** ADR-317 Phase 3 — the rows' values by the Columns (`CatalogDomRuntime.tableCellValues`). */
  tableCellValues?: (
    tableId: string,
    rows: readonly string[],
    columns: readonly string[],
  ) => readonly (readonly unknown[])[];
  /** ADR-317 — a Table 「Paste」's cells written at once (`CatalogDomRuntime.editTableCells`). */
  editTableCells?: (
    tableId: string,
    cells: readonly CatalogCellWrite[],
  ) => CatalogTableCellsWrite;
  /** ADR-315 Phase 4 — the widths RAC's column resize left (RAC keys, px): the session's. */
  resizeTableColumns?: (
    tableId: string,
    widths: Readonly<Record<string, number>>,
  ) => void;
  /** ADR-315 Phase 4 — a Table's state widths by RAC key (the session's). */
  tableColumnWidths?: (
    tableId: string,
  ) => Readonly<Record<string, number>> | undefined;
  /** ADR-315 Phase 4 — a drawn Column's menu items · an item pressed (the session's). */
  tableColumnMenu?: (
    tableId: string,
    racKey: string,
  ) => readonly CatalogColumnMenuItem[];
  runTableColumnMenu?: (
    tableId: string,
    racKey: string,
    id: CatalogColumnMenuItemId,
  ) => void;
  /** ADR-315 Phase 4 증분 5 — a header drag's drop, asked or done (the session's). */
  dropTableColumn?: (
    tableId: string,
    fromKey: string,
    toKey: string,
    apply: boolean,
  ) => boolean;
  /** ADR-315 Phase 4 증분 4c — a drawn Column's filter dialog · its write (the session's). */
  tableColumnFilter?: (
    tableId: string,
    racKey: string,
  ) => CatalogColumnFilterView | undefined;
  setTableColumnFilter?: (
    tableId: string,
    racKey: string,
    condition: CatalogTableColumnFilter["condition"] | undefined,
  ) => void;
  /** ADR-342 Decision 8 — a Table's hierarchy set by a rule (`treeBy` runtime prop): the session's. */
  treeTable?: (tableId: string, by: unknown) => void;
  /** ADR-315 Phase 3 — a Table's search set by a rule (`searchText` runtime prop): the session's. */
  searchTable?: (tableId: string, text: unknown) => void;
  /** ADR-315 Phase 4 — a column chooser Menu's selection: the columns shown (`chooseTableColumns`). */
  chooseTableColumns?: (menuId: string, keys: unknown) => void;
  /**
   * ADR-315 증분 4d — the Table state's column slices a rule's Do writes and reads: a Table's shown
   * columns, a Column's pinned side and filter value (`concepts/tableColumns.ts`). They are the
   * session's, never a record override.
   */
  /** ADR-318 Phase 5 — a write the session may keep (a 「Remember sizes」 Panel's size · collapse). */
  rememberRuntimeProps?: (
    id: string,
    patch: Readonly<Record<string, unknown>>,
  ) => void;
  tableColumnState?: {
    read(recordId: string, prop: string): unknown;
    write(recordId: string, prop: string, value: unknown): void;
  };
  /**
   * ADR-281 Decision 6 — a page root's `colorScheme` set by a rule: the session shows the theme in
   * that color mode (its CSS variables and `data-theme`, the theme's own variable sets).
   */
  colorScheme?: (mode: "light" | "dark") => void;
  /**
   * ADR-281 Decision 5 — a Form's submit to an endpoint (the session's `submitApiEndpoint`): settles
   * later — a failure is reported and shown as a toast here (user decision 3).
   */
  submitEndpoint?: (endpointId: string, body: unknown) => Promise<unknown>;
  /** ADR-281 user decision 3, second step — the session appends the value (`CatalogPreviewSession.append`). */
  append?: DispatchDeps["append"];
  /** `CatalogPreviewSession.insert` · `move` (`useListData`'s positions). */
  insert?: DispatchDeps["insert"];
  move?: DispatchDeps["move"];
  /** `CatalogPreviewSession.update` · `remove` (`useListData.update` · `remove`). */
  update?: DispatchDeps["update"];
  remove?: DispatchDeps["remove"];
  /**
   * `useAsyncList.reload()` — the session loads the collection again (`CatalogPreviewSession.reload`):
   * settles later — a failure is reported and shown as a toast here.
   */
  reloadCollection?: (collectionId: string) => Promise<unknown>;
  /** `useAsyncList.loadMore()` · `setFilterText(text)` (the session's) — reported like `reload`. */
  loadMore?: (collectionId: string) => Promise<unknown>;
  /**
   * ADR-324 — a 「모아서 저장」 collection's save (`CatalogPreviewSession.saveChanges`): its result
   * is shown as a toast (Decision 7 — saved · failed · conflict counts); `ok` false = a row stays.
   */
  saveChanges?: (
    collectionId: string,
    choice?: {
      scope: "conflicts" | "link" | "pending";
      keys?: readonly string[];
    },
  ) => Promise<{ ok: boolean; message: string; reason?: string }>;
  /** ADR-324 — drop a collection's unsaved changes (`CatalogPreviewSession.discardChanges`). */
  discardChanges?: (
    collectionId: string,
    keys?: readonly string[],
    scope?: "conflicts" | "pending",
  ) => void;
  /** A windowed Table's rows drawn without records (`CatalogPreviewSession.showRows`). */
  showRows?: (
    owner: string,
    first: number,
    last: number,
    total: number,
    ahead?: number,
  ) => void;
  /** ADR-310 「더 보기」 — a bound list's end grows its window (`CatalogPreviewSession.showMore`). */
  showMore?: (
    collectionId: string,
    ownerId: string,
    moreLoaded: boolean,
  ) => Promise<unknown>;
  setFilterText?: (
    collectionId: string,
    filterText: string,
  ) => Promise<unknown>;
  /** The collection a record's text filters on the server (`CatalogPreviewSession.serverFilterOf`). */
  serverFilterOf?: (recordId: string) => string | undefined;
  /** ADR-320 Phase 3 — a running filter bar's scope (`CatalogTableController.filterBarAccess`). */
  filterBarAccess?: (recordId: string) => CatalogFilterBarAccess | undefined;
  /** ADR-322 Phase 6 — a Cascader's levels loaded one by one (`CatalogPreviewSession.cascaderLevels`). */
  cascaderLevels?: (recordId: string) => CatalogCascaderLevels | undefined;
  /**
   * ADR-320 Phase 5 (§5.9) — a rule's Do on a bar's scope (`CatalogTableController.filterBarDo`), its
   * named state (the applied conditions' count) and the scope's changes (When 「필터 변경」).
   */
  filterBarDo?: (
    recordId: string,
    write: "add" | "remove" | "clear",
    value: unknown,
  ) => { ok: boolean; reason?: string };
  filterBarApplied?: (recordId: string) => number;
  subscribeFilterScopes?: (
    listener: (change: {
      barId: string;
      appliedChanged: boolean;
      byRule: boolean;
    }) => void,
  ) => () => void;
  /** Whether a collection pages (`CatalogPreviewSession.pages`). */
  pages?: (collectionId: string) => boolean;
  /** ADR-310 「더 보기」 (`CatalogPreviewSession.moreLoaded`). */
  moreLoaded?: (collectionId: string, ownerId: string) => boolean;
  /** ADR-310 Decision 11 — a collection's load (`CatalogPreviewSession.loadingStateOf`). */
  loadingOf?: (collectionId: string) => string;
  /** ADR-310 Phase 7 — a paged list's page (`CatalogPreviewSession.pageOf` · `goToPage`). */
  pageOf?: (listId: string) => CatalogListPage | undefined;
  goToPage?: (
    listId: string,
    to: number | "previous" | "next",
  ) => Promise<unknown>;
  /** A Pagination's 「Rows per page」 pick (`CatalogPreviewSession.setPageSize`). */
  setPageSize?: (listId: string, size: number) => Promise<unknown>;
}

/**
 * ADR-248 4e-6 Preview rule execution over the catalog document: each interaction becomes a
 * shared rule on the records its owner is drawn as, run by the shared dispatcher (the old
 * Preview's `createElementHandlers`). Navigation moves the Preview's page by route; a toast shows
 * in the Preview; a capability writes a prop override of its target record (runtime only — the
 * document and the Builder never see it). `setState` writes the session's runtime values.
 */
/** A failure the session reports (a load · a submit) — S2's error toast (`ToastQueue.negative`). */
const FAILURE_TOAST: CatalogToastOptions = { variant: "negative" };

/** Bound components whose selection is one key (`selectedKey`) — a load's first key. */
const LOADED_SINGLE_SELECTION_TYPES: ReadonlySet<string> = new Set([
  "ComboBox",
]);
/** Bound collections whose selection is a key set (`selectedKeys`). */
const LOADED_MULTIPLE_SELECTION_TYPES: ReadonlySet<string> = new Set([
  "ListBox",
  "GridList",
  "Table",
  "Tree",
  "TagGroup",
]);

/** ADR-315 증분 4d — the Do-written props that are the Table state's column slices. */
/** ADR-334 Phase 4 — a Gantt root's state props: its Table state's `timeline` (scale · period). */
export const GANTT_VIEW_PROPS: readonly string[] = ["scale", "referenceDate"];
const TABLE_COLUMN_STATE_PROPS = {
  Table: ["visibleColumns"],
  Column: ["pinned", "filterValue"],
  // (ADR-315 Phase 5 증분 5f — a data row's pinned side: the Table state's `pinnedRows`.)
  Row: ["pinned"],
  Gantt: GANTT_VIEW_PROPS,
} as const satisfies Record<string, readonly string[]>;
const TABLE_COLUMN_STATE_KEYS: readonly string[] = [
  ...TABLE_COLUMN_STATE_PROPS.Table,
  ...TABLE_COLUMN_STATE_PROPS.Column,
  ...TABLE_COLUMN_STATE_PROPS.Gantt,
];

/**
 * A refused submit's field errors (`EndpointSubmitError.validationErrors` — the endpoint's
 * `errorsPath`): read by shape, so this module does not load the submit executor.
 */
function endpointValidationErrors(
  error: unknown,
): Record<string, readonly string[]> | undefined {
  const errors =
    error !== null && typeof error === "object"
      ? (error as { validationErrors?: unknown }).validationErrors
      : undefined;
  return errors !== null &&
    typeof errors === "object" &&
    Object.keys(errors).length
    ? (errors as Record<string, readonly string[]>)
    : undefined;
}

export class CatalogPreviewInteractions implements CatalogDomRuntime {
  private index: InteractionIndex = buildInteractionIndex([]);
  /** ADR-294 — the `property:<key>` rules by the instance occurrence that receives them. */
  private receivers: CatalogEventReceivers = new Map();
  /** ADR-294 — the events being received now (`occurrence` + key): a cycle fails, never loops. */
  private readonly emitting = new Set<string>();
  /** Record → its rules' signature (which rules, which triggers): a change re-renders it. */
  private signatures = new Map<string, string>();
  /** Ratings with a named value or a running half star must reconcile when their mode changes. */
  private readonly ratingModes = new Map<string, boolean>();
  private readonly syncingRatingMirrors = new Set<string>();
  private readonly propOverrides = new Map<string, Record<string, unknown>>();
  /**
   * Each runtime prop's declared value when it was written (JSON): a Builder change of that
   * declaration drops the runtime value, so the Preview follows the new declaration (ADR-250 R2).
   */
  private readonly declaredAt = new Map<string, Record<string, string>>();
  /** Something is kept under a layout's place — until then a record's own id is its only key. */
  private keepsLayoutState = false;
  private readonly merged = new WeakMap<
    object,
    { shared: object; value: Record<string, unknown> }
  >();
  private readonly revisions = new Map<string, number>();
  private readonly listeners = new Map<string, Set<() => void>>();
  private readonly deps: DispatchDeps;
  private readonly unsubscribe: () => void;
  private readonly unsubscribeLoadedSelection?: () => void;
  private readonly unsubscribeFilterScopes?: () => void;

  get schedule() {
    return this.options.schedule;
  }

  constructor(private readonly options: CatalogPreviewInteractionsOptions) {
    // A load a rule started settles later: its failure is reported and shown as a toast.
    const settleLoad = (
      load: Promise<unknown>,
      collectionId: string,
      what: string,
    ) =>
      load.catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        console.warn(
          `[interactions] collection ${collectionId} ${what} 실패 — ${message}`,
        );
        options.showToast(message, FAILURE_TOAST);
      });
    this.deps = {
      getElement: (id) => {
        const record = options.root()?.domInputs.get(id);
        const graph = options.graph();
        if (!record || !graph) return undefined;
        let type: string;
        try {
          type = definitionTypeName(graph, record.definitionId as DefinitionId);
        } catch {
          type = "";
        }
        const override = this.overrideOf(id);
        return {
          type,
          props: {
            ...(record.props as Record<string, unknown>),
            // (A Resizable Handle's look is drawn from its Group too: a rule's toggle flips what is
            //  drawn — `catalogResizableHandleStateProps`, the DOM's read; 2026-12-06.)
            ...(type === RESIZABLE_HANDLE_TYPE
              ? catalogResizableHandleStateProps(
                  record,
                  (recordId) => options.root()?.domInputs.get(recordId),
                  (recordId) => this.overrideOf(recordId),
                )
              : {}),
            ...override,
          },
        };
      },
      updateElementProps: (id, patch) => this.setRuntimeProps(id, patch),
      invokeCollectionAction: (collectionId, actionId, value) => {
        const collection = options.graph()?.getEntry(collectionId as never) as
          CollectionEntry | undefined;
        const action = collection?.actions?.find(
          (item) => item.id === actionId,
        );
        const graph = options.graph();
        const language = graph ? catalogSiteLanguage(graph) : "en";
        const words = businessActionWords(language);
        if (!action || !options.submitEndpoint)
          return { ok: false, reason: words.noRunPath };
        const rows = Array.isArray(value) ? value : [value];
        if (
          !rows.length ||
          rows.some(
            (row) => !row || typeof row !== "object" || Array.isArray(row),
          )
        )
          return { ok: false, reason: words.needRows };
        const settled = executeBusinessAction(
          resolveBusinessActionFields(action, collection?.schema ?? []),
          rows,
          {
            language,
            confirm: async (message) => globalThis.confirm(message),
            submit: async (endpoint, row) => {
              await options.submitEndpoint!(
                endpoint.replace(/^data:endpoint:/, ""),
                row,
              );
            },
            reload: async (id) => {
              if (!options.reloadCollection)
                throw new Error(words.noReloadPath);
              await options.reloadCollection(
                id.replace(/^data:collection:/, ""),
              );
            },
          },
        ).then(
          (results) => {
            const failed = results.filter((row) => !row.ok);
            const reason = failed.map((row) => row.reason).join(" · ");
            if (failed.length) options.showToast(reason, FAILURE_TOAST);
            return { ok: !failed.length, reason };
          },
          (error: unknown) => ({
            ok: false,
            reason: error instanceof Error ? error.message : String(error),
          }),
        );
        return { ok: true, settled };
      },
      callEndpoint: (endpointId, body, elementId) => {
        const submit = options.submitEndpoint;
        if (!submit) return { ok: false, reason: "endpoint 제출 서비스 없음" };
        // S2 Form `validationErrors` (S2 체크리스트 부록 D.3 2단계): the response's field errors go
        // on the Form that sent it (the rule's owner, or the nearest Form around it) — a success
        // clears them. The Dos after it wait for the response and stop when it failed.
        const form = elementId ? this.formOf(elementId) : undefined;
        const settled = submit(endpointId, body).then(
          () => {
            if (form && this.overrideOf(form)?.validationErrors !== undefined)
              this.setRuntimeProps(form, { validationErrors: {} });
            return { ok: true };
          },
          (error: unknown) => {
            const message =
              error instanceof Error ? error.message : String(error);
            const fieldErrors = endpointValidationErrors(error);
            if (form && fieldErrors) {
              this.setRuntimeProps(form, { validationErrors: fieldErrors });
              return {
                ok: false,
                reason: `endpoint ${endpointId} 입력 오류 — ${Object.keys(fieldErrors).join(", ")}`,
              };
            }
            options.showToast(message, FAILURE_TOAST);
            return {
              ok: false,
              reason: `endpoint ${endpointId} 제출 실패 — ${message}`,
            };
          },
        );
        return { ok: true, settled };
      },
      ...(options.editSeq && options.beginSave
        ? { editSeq: options.editSeq, beginSave: options.beginSave }
        : {}),
      ...(options.append ? { append: options.append } : {}),
      ...(options.update ? { update: options.update } : {}),
      ...(options.remove ? { remove: options.remove } : {}),
      ...(options.insert ? { insert: options.insert } : {}),
      ...(options.move ? { move: options.move } : {}),
      // `useListData.removeSelectedItems()` — the list's selection is what the components showing
      // the collection select (each bound record's current selection — the render's value).
      selectedKeysOf: (collectionId) => {
        const root = options.root();
        const graph = options.graph();
        if (!root || !graph) return [];
        const keys = new Set<string>();
        for (const record of root.domInputs.values()) {
          const source = graph.getEntry(record.sourceId as never);
          const binding = source?.kind === "node" ? source.binding : undefined;
          if (binding?.collectionId !== `data:collection:${collectionId}`)
            continue;
          const selected = catalogRuntimeStateOf(
            root,
            record,
            this.overrideOf(record.id),
            "selectedKeys",
            (recordId) => this.overrideOf(recordId),
          );
          if (selected === "all") return "all";
          if (Array.isArray(selected) || selected instanceof Set)
            for (const key of selected) keys.add(String(key));
        }
        return [...keys];
      },
      clearSelectionOf: (collectionId) => {
        const root = options.root();
        const graph = options.graph();
        if (!root || !graph) return;
        for (const record of [...root.domInputs.values()]) {
          const source = graph.getEntry(record.sourceId as never);
          const binding = source?.kind === "node" ? source.binding : undefined;
          if (binding?.collectionId !== `data:collection:${collectionId}`)
            continue;
          const selected = catalogRuntimeStateOf(
            root,
            record,
            this.overrideOf(record.id),
            "selectedKeys",
            (recordId) => this.overrideOf(recordId),
          );
          if (selected !== undefined)
            this.setRuntimeProps(record.id, { selectedKeys: [] });
        }
      },
      reload: (collectionId) => {
        const reload = options.reloadCollection;
        if (!reload)
          return { ok: false, reason: "collection 다시 읽기 서비스 없음" };
        settleLoad(reload(collectionId), collectionId, "다시 읽기");
        return { ok: true };
      },
      saveChanges: (collectionId, choice) => {
        const save = options.saveChanges;
        if (!save) return { ok: false, reason: "collection 저장 서비스 없음" };
        const settled = save(collectionId, choice).then(
          (result) => {
            options.showToast(
              result.message,
              result.ok
                ? { variant: "positive", timeout: 5000 }
                : FAILURE_TOAST,
            );
            return result.ok
              ? { ok: true }
              : { ok: false, reason: result.reason ?? result.message };
          },
          (error: unknown) => {
            const message =
              error instanceof Error ? error.message : String(error);
            console.warn(
              `[interactions] collection ${collectionId} 저장 실패 — ${message}`,
            );
            options.showToast(message, FAILURE_TOAST);
            return { ok: false, reason: message };
          },
        );
        return { ok: true, settled };
      },
      discardChanges: (collectionId, keys, scope) => {
        if (!options.discardChanges)
          return { ok: false, reason: "collection 변경 취소 서비스 없음" };
        options.discardChanges(collectionId, keys, scope);
        return { ok: true };
      },
      loadMore: (collectionId) => {
        if (!options.loadMore)
          return { ok: false, reason: "collection 더 불러오기 서비스 없음" };
        settleLoad(options.loadMore(collectionId), collectionId, "더 불러오기");
        return { ok: true };
      },
      setFilterText: (collectionId, filterText) => {
        if (!options.setFilterText)
          return { ok: false, reason: "collection 검색 서비스 없음" };
        settleLoad(
          options.setFilterText(collectionId, filterText),
          collectionId,
          "검색",
        );
        return { ok: true };
      },
      // ADR-280 Decision 8 — the state RAC shows (the render reads the same function).
      getRuntimeState: (id, prop) => {
        if (this.tableColumnPropsOf(id).includes(prop))
          return options.tableColumnState!.read(id, prop);
        // (ADR-320 Phase 5 — a bar's named state is its scope's: the applied conditions' count.)
        if (
          prop === "appliedFilters" &&
          options.filterBarApplied &&
          options.root()?.domInputs.get(id)?.ruleId === "FilterBar"
        )
          return options.filterBarApplied(id);
        const root = options.root();
        const record = root?.domInputs.get(id);
        return root && record
          ? catalogRuntimeStateOf(
              root,
              record,
              this.overrideOf(id),
              prop,
              (recordId) => this.overrideOf(recordId),
            )
          : undefined;
      },
      // ADR-308 Decision 3 — an item's selection · expansion is its group's (`groupSelection.ts`).
      groupStateOf: (id, prop) => {
        const root = options.root();
        const record = root?.domInputs.get(id);
        if (!root || !record) return undefined;
        const get = (recordId: string) => root.domInputs.get(recordId);
        const typeOf = (node: typeof record) => catalogTypeName(root, node);
        if (prop === "isSelected") {
          const group = catalogSelectionGroupOf(record, get, typeOf);
          if (!group) return undefined;
          const type = typeOf(group);
          const [controlledProp] = catalogGroupSelectionProps(type)!;
          const props = { ...group.props, ...this.overrideOf(group.id) };
          const many = catalogGroupSelectsMany(type, props);
          return {
            groupId: group.id,
            prop: controlledProp,
            key: catalogItemKey(record, typeOf),
            single: !many,
            // (A key list prop — `selectedKeys`, a CheckboxGroup's · multiple Select's `value` —
            //  holds a list even while it selects one.)
            shape: many || controlledProp === "selectedKeys" ? "keys" : "key",
            itemKeys: catalogGroupItems(group, get, typeOf).map((item) =>
              catalogItemKey(item, typeOf),
            ),
          };
        }
        if (prop === "isExpanded") {
          const type = typeOf(record);
          const group =
            type === "Disclosure"
              ? catalogAccordionOf(record, get, typeOf)
              : type === "TreeItem"
                ? catalogSelectionGroupOf(record, get, typeOf)
                : undefined;
          if (!group) return undefined;
          const props = { ...group.props, ...this.overrideOf(group.id) };
          return {
            groupId: group.id,
            prop: "expandedKeys",
            key: catalogItemKey(record, typeOf),
            single:
              typeOf(group) === "Accordion" &&
              props.allowsMultipleExpanded !== true,
            shape: "keys",
            itemKeys: catalogGroupItems(group, get, typeOf).map((item) =>
              catalogItemKey(item, typeOf),
            ),
          };
        }
        return undefined;
      },
      stateOwnerOf: (id, prop) => {
        const root = options.root();
        const record = root?.domInputs.get(id);
        if (!root || !record || prop !== "isOpen") return undefined;
        const typeOf = (node: typeof record) => catalogTypeName(root, node);
        return CATALOG_OPEN_BODY_TYPES.has(typeOf(record))
          ? catalogOpenOwnerOf(root, id, typeOf)
          : undefined;
      },
      getConstraintContext: (id) => {
        const root = options.root();
        const record = root?.domInputs.get(id);
        if (!root || !record) return {};
        const toggleGroup = catalogToggleGroupOf(
          record,
          (recordId) => root.domInputs.get(recordId),
          (node) => catalogTypeName(root, node),
        );
        const actionGroup =
          catalogTypeName(root, record) === "ActionButton"
            ? catalogActionButtonGroupOf(
                record,
                (id) => root.domInputs.get(id),
                (node) => catalogTypeName(root, node),
              )
            : undefined;
        const group = toggleGroup ?? actionGroup;
        const groupProps = group
          ? { ...group.props, ...this.overrideOf(group.id) }
          : undefined;
        // ADR-281 Decision 3 — what a page root · frame passes down, for the props the target's
        // RAC context takes (the render ORs them in — `catalogInheritedFlags`).
        const fromHosts = catalogAncestorInherited(
          record,
          (recordId) => root.domInputs.get(recordId),
          (node) => catalogTypeName(root, node),
          (node) => ({ ...node.props, ...this.overrideOf(node.id) }),
        );
        const takes =
          catalogInheritedTakes(catalogTypeName(root, record), fromHosts) ?? [];
        const hostFlag = (flag: "isDisabled" | "isReadOnly") =>
          takes.includes(flag) && fromHosts[flag] === true;
        const inherited = {
          isDisabled:
            (groupProps?.isDisabled === true &&
              (!actionGroup ||
                (this.overrideOf(record.id)?.isDisabled ??
                  record.props.isDisabled) !== false)) ||
            hostFlag("isDisabled"),
          isReadOnly: groupProps?.isReadOnly === true || hostFlag("isReadOnly"),
        };
        return {
          ...(groupProps || inherited.isDisabled || inherited.isReadOnly
            ? { inherited }
            : {}),
          ...catalogCollectionItemKeys(root, record),
          // (ADR-322 Phase 4 — a Cascader refuses a key no single pickable item carries.)
          ...(record.ruleId === "EventCalendar"
            ? {
                refuseValue: (prop: string | undefined, value: unknown) => {
                  if (prop === "calendarView") {
                    const { groupId, displayId, resourcesId } =
                      eventCalendarSelectedView(
                        record,
                        (id) => root.domInputs.get(id),
                        (n) => root.typeOf(n),
                      );
                    // (A view the header can show: its period among the period Select's items —
                    //  in its Popover's ListBox — a list with the display toggle, 「Resources」 with
                    //  its toggle.)
                    const known = CATALOG_EVENT_CALENDAR_VIEWS.find(
                      (view) => view === value,
                    );
                    const parts = known && eventCalendarViewParts(known);
                    const group = groupId && root.domInputs.get(groupId);
                    const found =
                      parts &&
                      group &&
                      catalogGroupItems(
                        group,
                        (id) => root.domInputs.get(id),
                        (n) => root.typeOf(n),
                      ).some((item) => item.props.id === parts.period) &&
                      (!parts.list || displayId) &&
                      (!parts.resources || resourcesId);
                    if (!found) return "달력에 없는 보기입니다.";
                  }
                  if (prop === "referenceDate" && value !== "!today") {
                    if (
                      typeof value !== "string" ||
                      !/^\d{4}-\d{2}-\d{2}$/.test(value)
                    )
                      return "유효한 날짜가 필요합니다.";
                    const date = new Date(value + "T00:00:00Z");
                    if (
                      !Number.isFinite(date.getTime()) ||
                      date.toISOString().slice(0, 10) !== value
                    )
                      return "유효한 날짜가 필요합니다.";
                  }
                  return undefined;
                },
              }
            : {}),
          // (ADR-334 Phase 4 — a Gantt's scale is one of its scales, its period a day.)
          ...(record.ruleId === "Gantt"
            ? {
                refuseValue: (prop: string | undefined, value: unknown) =>
                  prop === "scale" &&
                  !(TABLE_TIMELINE_SCALES as readonly unknown[]).includes(value)
                    ? "간트에 없는 척도입니다."
                    : prop === "referenceDate" &&
                        value !== "!today" &&
                        !catalogTimelineDay(value)
                      ? "유효한 날짜가 필요합니다."
                      : undefined,
              }
            : {}),
          ...(catalogTypeName(root, record) === CASCADER_TYPE
            ? {
                refuseValue: (prop: string | undefined, next: unknown) =>
                  prop === "value"
                    ? cascaderValueRefusal(
                        cascaderTableOf(
                          record,
                          (recordId) => root.domInputs.get(recordId),
                          (node) => catalogTypeName(root, node),
                          this.cascaderLevels(record.id),
                        ),
                        next,
                      )
                    : undefined,
              }
            : {}),
        };
      },
      // ADR-280 Decision 9 — Form submit · reset through the form element (RAC delegates to it).
      invokeImperative: (id, capability) => {
        const form = globalThis.document?.querySelector(
          `form[data-catalog-id="${id.replace(/["\\]/g, "\\$&")}"]`,
        );
        if (!(form instanceof HTMLFormElement))
          return { ok: false, reason: `form 요소 없음: ${id}` };
        if (capability === "submit") form.requestSubmit();
        else if (capability === "reset") form.reset();
        else
          return {
            ok: false,
            reason: `imperative capability 미지원: ${capability}`,
          };
        return { ok: true };
      },
      navigate: (path) => {
        // By route, with `:param` routes and the 404 fallback (the session's router) when the
        // host has one; else the exact route only.
        if (options.navigateTo) {
          options.navigateTo(path);
          return;
        }
        const graph = options.graph();
        const project = graph?.getEntry(graph.projectId);
        if (project?.kind !== "project") return;
        const pageId = project.pageIds.find((id) => {
          const page = graph!.getEntry(id);
          return page?.kind === "page" && page.route === path;
        });
        if (pageId) options.navigate(pageId);
      },
      filterScope: (id, write, value) =>
        options.filterBarDo
          ? options.filterBarDo(id, write, value)
          : { ok: false, reason: "필터 범위 서비스 없음" },
      showToast: options.showToast,
      ...(options.writeState ? { writeState: options.writeState } : {}),
      ...(options.readState ? { readState: options.readState } : {}),
      ...(options.readParams ? { readParams: options.readParams } : {}),
      emit: (request) => this.emit(request),
    };
    this.refresh();
    this.unsubscribe = options.subscribe(() => this.refresh());
    this.unsubscribeLoadedSelection = options.subscribeLoadedSelection?.(
      (collectionId, keys, join) => this.selectLoaded(collectionId, keys, join),
    );
    this.unsubscribeFilterScopes = options.subscribeFilterScopes?.((change) =>
      this.filterChanged(change.barId, change.appliedChanged, change.byRule),
    );
  }

  /**
   * ADR-320 Phase 5 — a bar's applied conditions changed: its records' When 「필터 변경」 runs (with
   * the count — `!event.count`) for a viewer's change; a Do's write moves its named state only (a
   * RAC change callback is the user's change's). The records drawn again read the count.
   */
  private filterChanged(barId: string, applied: boolean, byRule: boolean) {
    const root = this.options.root();
    if (!root) return;
    for (const recordId of root.recordsOfSource(barId)) {
      this.touch(recordId);
      if (!applied) continue;
      const count = this.options.filterBarApplied?.(recordId) ?? 0;
      if (!byRule) {
        const handlers = this.handlersOf(recordId) as {
          onFilterChange?: (count: number) => void;
        };
        handlers.onFilterChange?.(count);
        continue;
      }
      const graph = this.options.graph();
      if (graph)
        for (const mirror of mirrorsOf(graph, root, recordId))
          if (mirror.prop === "appliedFilters")
            this.deps.writeState?.({
              variableId: mirror.variableId,
              op: "set",
              value: normalizeImplicitStateValue(mirror.type, count),
            });
    }
  }

  dispose(): void {
    this.unsubscribe();
    this.unsubscribeLoadedSelection?.();
    this.unsubscribeFilterScopes?.();
    this.listeners.clear();
  }

  /**
   * Rebuild the rules from the document (after each update) and re-render the records whose rules
   * changed — a rule added on its own changes no record, so its node would not render again.
   */
  private refresh(): void {
    const graph = this.options.graph();
    const root = this.options.root();
    const all = graph && root ? catalogPreviewRules(graph, root) : [];
    // (ADR-294: a `property:<key>` rule receives an event — not a RAC handler of its record.)
    const rules = all.filter(
      (rule) => componentEventKeyOf(rule.trigger) === undefined,
    );
    this.receivers =
      graph && root && rules.length !== all.length
        ? catalogEventReceivers(graph, root, all)
        : new Map();
    this.index = buildInteractionIndex(rules);
    const signatures = new Map<string, string>();
    for (const rule of rules)
      signatures.set(
        rule.elementId,
        `${signatures.get(rule.elementId) ?? ""}|${rule.id}:${rule.trigger}:${JSON.stringify(rule.actions)}`,
      );
    // A named RAC state adds an observer to its node's records: naming one re-renders them too.
    const project = graph?.getEntry(graph.projectId);
    if (graph && root && project?.kind === "project")
      for (const variableId of project.stateVariableIds) {
        const entry = graph.getEntry(variableId);
        if (entry?.kind !== "stateVariable" || !entry.source) continue;
        for (const id of root.recordsOfSource(entry.source.nodeId)) {
          const record = root.domInputs.get(id);
          if (
            entry.source.prop === "value" &&
            record?.ruleId === "Rating" &&
            !this.ratingModes.has(id)
          )
            this.ratingModes.set(id, record.props.isReadOnly === true);
          signatures.set(
            id,
            `${signatures.get(id) ?? ""}|${entry.id}<-${entry.source.prop}`,
          );
        }
      }
    const changed = new Set<string>();
    for (const [id, signature] of signatures)
      if (this.signatures.get(id) !== signature) changed.add(id);
    for (const id of this.signatures.keys())
      if (!signatures.has(id)) changed.add(id);
    this.signatures = signatures;
    for (const id of changed) this.touch(id);
    if (root) this.syncRatingModes(root);
  }

  private syncRatingModes(root: CatalogCompositionRoot): void {
    for (const [id, previous] of this.ratingModes) {
      const record = root.domInputs.get(id);
      if (record?.ruleId !== "Rating") {
        this.ratingModes.delete(id);
        continue;
      }
      const readOnly = record.props.isReadOnly === true;
      if (readOnly === previous) continue;
      // A mirror write can synchronously refresh the session again.
      this.ratingModes.set(id, readOnly);
      const override = this.overrideOf(id);
      if (override?.value !== undefined) {
        const value = catalogRatingValue(override.value, readOnly);
        if (value !== override.value) this.setRuntimeProps(id, { value });
      } else {
        // Keep authored/bound values live: changing the mode alone is not a runtime value override.
        const value = catalogRatingValue(
          record.props.value ?? record.props.defaultValue,
          readOnly,
        );
        // If writing the mirror switches this same Rating back synchronously, its mode depends
        // on its own value. Keep the whole-star value valid in both modes to settle the condition.
        if (this.syncingRatingMirrors.has(id)) {
          this.setRuntimeProps(id, { value: catalogRatingValue(value, false) });
          continue;
        }
        this.syncingRatingMirrors.add(id);
        try {
          this.mirrorRuntimeProps(id, { value });
        } finally {
          this.syncingRatingMirrors.delete(id);
        }
      }
    }
  }
  /**
   * ADR-294 — an origin rule's `emit`: the innermost boundary of the firing record that draws an
   * instance of the event's component receives it; its `property:<key>` rules run in their own
   * record's context with `!event.value`. (The event always leaves the template that holds the
   * rule's node, so a receiving rule that sends again goes further out — the re-entry guard is a
   * defense, not a path.) No boundary = the origin drawn by itself (no instance holds it):
   * nobody receives it, as no rule does — a success with `listeners: 0` (user decision 3).
   */
  private emit(request: {
    propertyKey: string;
    value: unknown;
    elementId: string;
    definitionId: string;
  }): { ok: boolean; reason?: string; listeners?: number } {
    const graph = this.options.graph();
    const root = this.options.root();
    if (!graph || !root) return { ok: false, reason: "문서가 없다" };
    const boundary = componentBoundariesOf(
      graph,
      root.domInputs,
      request.elementId,
    ).find((item) => item.definitionId === request.definitionId);
    if (!boundary) return { ok: true, listeners: 0 };
    const rules =
      this.receivers.get(boundary.occurrence)?.get(request.propertyKey) ?? [];
    const running = `${boundary.occurrence}\u0000${request.propertyKey}`;
    if (this.emitting.has(running))
      return { ok: false, reason: "EMIT_REENTRANT" };
    this.emitting.add(running);
    try {
      for (const rule of rules) {
        const outcome = executeInteractionRule(rule, this.deps, {
          ...this.contextOf(rule.elementId),
          event: { value: request.value },
        });
        if (!outcome.ok)
          return {
            ok: false,
            reason: `${rule.trigger}: ${outcome.reason ?? "failed"}`,
          };
        // (A Do that settles later — `callEndpoint`: the rest of its list runs after it; that
        //  failure has no caller waiting, so it is reported here.)
        if (outcome.settled)
          void catalogFinalOutcome(outcome).then((final) => {
            if (!final.ok)
              (this.options.report ?? warn)(rule, final.reason ?? "failed");
          });
      }
    } finally {
      this.emitting.delete(running);
    }
    return { ok: true, listeners: rules.length };
  }
  /** A record's rule context (as its handlers run): element variables · `!item`. */
  private contextOf(id: string): DispatchContext {
    const ownerRecord = this.options.ownerRecord;
    return {
      instanceKeyFor: (ownerId) => ownerRecord?.(id, ownerId) ?? ownerId,
      ...this.itemsContext(id),
    };
  }
  private touch(id: string): void {
    this.revisions.set(id, (this.revisions.get(id) ?? 0) + 1);
    for (const notify of [...(this.listeners.get(id) ?? [])]) notify();
  }

  /**
   * `!item.<arg>` on this record: the items its keys name in the collection it shows (its own
   * binding — an instance's on the node it collapses), and whether its selection is single.
   */
  private itemsContext(
    id: string,
  ): Pick<DispatchContext, "itemsOf" | "itemReferences" | "singleSelection"> {
    const itemsByKeys = this.options.itemsByKeys;
    if (!itemsByKeys) return {};
    const collectionOf = (): string | undefined => {
      const graph = this.options.graph();
      const record = this.options.root()?.domInputs.get(id);
      if (!graph || !record) return undefined;
      for (const sourceId of [
        record.sourceId,
        ...(record.collapsedSourceIds ?? []),
      ]) {
        const entry = graph.getEntry(sourceId as never);
        const collectionId =
          entry?.kind === "node" ? entry.binding?.collectionId : undefined;
        if (collectionId) return collectionId.replace(/^data:collection:/, "");
      }
      return undefined;
    };
    const references = () => {
      const collectionId = collectionOf();
      return collectionId
        ? this.options.itemReferences?.(collectionId)
        : undefined;
    };
    return {
      itemsOf: (keys) => {
        const record = this.options.root()?.domInputs.get(id);
        if (!record) return undefined;
        // (ADR-327 Decision 5 — a Chart's items are its drawn marks', not the collection's rows.)
        if (record.ruleId === "Chart")
          return catalogChartItems(record.props, keys, id);
        const collectionId = collectionOf();
        return collectionId ? itemsByKeys(collectionId, keys) : undefined;
      },
      // (Read when a rule reads an item's path, as its items are.)
      itemReferences: {
        targetOf: (field) => references()?.targetOf(field),
        get childrenKey() {
          return references()?.childrenKey;
        },
      },
      // (Read at render, as RAC reads `selectionMode` — a change renders the record again.)
      singleSelection:
        this.options.root()?.domInputs.get(id)?.props.selectionMode ===
        "single",
    };
  }

  revisionOf(id: string): number {
    return this.revisions.get(id) ?? 0;
  }
  handlersOf(id: string) {
    const rules = createElementHandlers(
      id,
      this.index,
      this.deps,
      (rule, outcome) => {
        if (!outcome.ok)
          (this.options.report ?? warn)(rule, outcome.reason ?? "failed");
      },
      // An element variable's value lives under the record drawing its owner in this context.
      this.contextOf(id),
    );
    const graph = this.options.graph();
    const root = this.options.root();
    const mirrors = graph && root ? mirrorsOf(graph, root, id) : [];
    if (!mirrors.length) return rules;
    const observe: Record<string, (...args: unknown[]) => void> = {};
    for (const mirror of mirrors) {
      const write = (raw: unknown) => {
        const outcome = this.deps.writeState?.({
          variableId: mirror.variableId,
          op: "set",
          value: normalizeImplicitStateValue(mirror.type, raw),
        });
        if (outcome && !outcome.ok)
          console.warn(
            `[state] ${mirror.variableId} 관찰 실패 — ${outcome.reason ?? "failed"}`,
          );
      };
      const previous = observe[mirror.event];
      observe[mirror.event] = previous
        ? (raw) => {
            previous(raw);
            write(raw);
          }
        : (raw) => write(raw);
    }
    // The observer runs first: a rule on the same event reads the new value.
    return composeEventHandlers(rules, observe);
  }
  /**
   * A record's runtime props: a capability's patch and the component's own state (a Disclosure or
   * Tree expanded by the user) — one value per prop, never the document (ADR-250).
   */
  pages(collectionId: string): boolean {
    return this.options.pages?.(collectionId) ?? false;
  }
  filterBarAccess(recordId: string): CatalogFilterBarAccess | undefined {
    return this.options.filterBarAccess?.(recordId);
  }
  cascaderLevels(recordId: string): CatalogCascaderLevels | undefined {
    return this.options.cascaderLevels?.(recordId);
  }
  serverFilterOf(recordId: string): string | undefined {
    return this.options.serverFilterOf?.(recordId);
  }
  setFilterText(collectionId: string, filterText: string): void {
    const load = this.options.setFilterText;
    if (!load) return;
    load(collectionId, filterText).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(
        `[interactions] collection ${collectionId} 검색 실패 — ${message}`,
      );
      this.options.showToast(message, FAILURE_TOAST);
    });
  }
  moreLoaded(collectionId: string, ownerId: string): boolean {
    return this.options.moreLoaded?.(collectionId, ownerId) ?? false;
  }
  loadingOf(collectionId: string): string | undefined {
    return this.options.loadingOf?.(collectionId);
  }
  pageOf(listId: string): CatalogListPage | undefined {
    return this.options.pageOf?.(listId);
  }
  /** ADR-335 — the list a Pagination record pages (its source node's `pagesOf`). */
  private pagedListOf(recordId: string): string | undefined {
    const root = this.options.root();
    const record = root?.domInputs.get(recordId);
    const source =
      record && root?.runtime.graph.getEntry(record.sourceId as never);
    return source?.kind === "node" ? source.pagesOf : undefined;
  }
  /** ADR-335 — a Pagination record's page (its list's — the session's), absent = not paging. */
  paginationPage(recordId: string): CatalogListPage | undefined {
    const listId = this.pagedListOf(recordId);
    return listId ? this.pageOf(listId) : undefined;
  }
  /**
   * ADR-335 Phase 1 (was ADR-310 Phase 7's click capture) — a Pagination's slot press: its list
   * steps back · forward or shows a page. The Pagination's `ButtonContext` slots (`previous` ·
   * `next` · `page-<n>` · `page-first` · `page-last`) call this; a step the page does not allow
   * does nothing (its button is disabled too).
   */
  paginate(recordId: string, to: number | "previous" | "next"): void {
    const listId = this.pagedListOf(recordId);
    if (!listId) return;
    const current = this.pageOf(listId);
    if (to === "previous" && !current?.canPrevious) return;
    if (to === "next" && !current?.canNext) return;
    if (typeof to === "number" && !(Number.isInteger(to) && to > 0)) return;
    this.goToPage(listId, to);
  }
  goToPage(listId: string, to: number | "previous" | "next"): void {
    this.options.goToPage?.(listId, to).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`[interactions] page ${String(to)} 실패 — ${message}`);
      this.options.showToast(message, FAILURE_TOAST);
    });
  }
  showRows(
    owner: string,
    first: number,
    last: number,
    total: number,
    ahead?: number,
  ): void {
    this.options.showRows?.(owner, first, last, total, ahead);
  }
  showMore(collectionId: string, ownerId: string, moreLoaded: boolean): void {
    const show = this.options.showMore;
    if (!show) {
      if (!moreLoaded && this.options.pages?.(collectionId))
        this.loadMore(collectionId);
      return;
    }
    show(collectionId, ownerId, moreLoaded).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(
        `[interactions] collection ${collectionId} 더 불러오기 실패 — ${message}`,
      );
      this.options.showToast(message, FAILURE_TOAST);
    });
  }
  loadMore(collectionId: string): void {
    const load = this.options.loadMore;
    if (!load) return;
    load(collectionId).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(
        `[interactions] collection ${collectionId} 더 불러오기 실패 — ${message}`,
      );
      this.options.showToast(message, FAILURE_TOAST);
    });
  }
  /**
   * `useAsyncList` load `selectedKeys` — the components showing a collection select the keys its
   * load returned (`selectedKeys={list.selectedKeys}`): a load's replace the selection, a
   * `loadMore`'s join it (a picker's `selectedKey` is the first; a single list keeps one).
   */
  selectLoaded(
    collectionId: string,
    keys: readonly string[] | "all",
    join: boolean,
  ): void {
    const root = this.options.root();
    const graph = this.options.graph();
    if (!root || !graph) return;
    // (ADR-310 Decision 11: a run over an item's own data selects in the list it sits in — the
    //  nearest collection above its rows.)
    const targets = new Map<string, CatalogConsumerNode>();
    for (const record of [...root.domInputs.values()]) {
      const source = graph.getEntry(record.sourceId as never);
      const binding = source?.kind === "node" ? source.binding : undefined;
      if (binding?.collectionId !== `data:collection:${collectionId}`) continue;
      let target: CatalogConsumerNode | undefined = record;
      if (source?.kind === "node" && source.repeat)
        for (
          target = root.domInputs.get(record.parentId);
          target;
          target = root.domInputs.get(target.parentId)
        ) {
          const type = catalogTypeName(root, target);
          // (A picker's list selects in its picker — `Select · ComboBox > Popover > ListBox`.)
          const inPicker =
            type === "ListBox" &&
            catalogTypeName(
              root,
              root.domInputs.get(target.parentId) ?? target,
            ) === "Popover";
          if (
            !inPicker &&
            (LOADED_MULTIPLE_SELECTION_TYPES.has(type) ||
              LOADED_SINGLE_SELECTION_TYPES.has(type) ||
              type === "Select")
          )
            break;
        }
      if (target) targets.set(target.id, target);
    }
    for (const record of targets.values()) {
      const type = catalogTypeName(root, record);
      // (A Select's selection is RAC's `value` — a key, or keys with `selectionMode: "multiple"`.)
      if (type === "Select") {
        if (keys === "all") continue;
        const multiple = record.props.selectionMode === "multiple";
        const current = catalogSelectValue(
          catalogRuntimeStateOf(
            root,
            record,
            this.overrideOf(record.id),
            "value",
          ),
          multiple,
        );
        const loaded = multiple ? [...keys] : (keys[0] ?? null);
        const next = !join
          ? loaded
          : multiple
            ? [...new Set([...(current as string[]), ...keys])]
            : (current ?? loaded);
        this.setRuntimeProps(record.id, { value: next });
        continue;
      }
      if (LOADED_SINGLE_SELECTION_TYPES.has(type)) {
        const current = catalogRuntimeStateOf(
          root,
          record,
          this.overrideOf(record.id),
          "selectedKey",
        );
        if (keys === "all") continue;
        if (join && current != null) continue;
        this.setRuntimeProps(record.id, { selectedKey: keys[0] ?? null });
        continue;
      }
      if (!LOADED_MULTIPLE_SELECTION_TYPES.has(type)) continue;
      const current = catalogRuntimeStateOf(
        root,
        record,
        this.overrideOf(record.id),
        "selectedKeys",
        (recordId) => this.overrideOf(recordId),
      );
      const before =
        current === "all"
          ? "all"
          : Array.isArray(current) || current instanceof Set
            ? [...current].map(String)
            : [];
      const next =
        keys === "all" || (join && before === "all")
          ? "all"
          : join
            ? [...new Set([...(before as string[]), ...keys])]
            : [...keys];
      const single = record.props.selectionMode === "single";
      this.setRuntimeProps(record.id, {
        selectedKeys:
          single && next !== "all"
            ? next.slice(join ? -1 : 0, join ? undefined : 1)
            : next,
      });
    }
  }
  pressTableSort(tableId: string, column: string, add: boolean): void {
    this.options.pressTableSort?.(tableId, column, add);
  }
  pinTableRow(
    tableId: string,
    rowKey: string,
    side: "top" | "bottom" | "none",
  ): void {
    this.options.pinTableRow?.(tableId, rowKey, side);
  }
  expandTableRows(tableId: string, keys: readonly string[]): void {
    this.options.expandTableRows?.(tableId, keys);
  }
  editTableRow(
    rowId: string,
    values: Readonly<Record<string, unknown>>,
  ): number | undefined {
    return this.options.editTableRow?.(rowId, values);
  }
  resizeTableColumns(
    tableId: string,
    widths: Readonly<Record<string, number>>,
  ): void {
    this.options.resizeTableColumns?.(tableId, widths);
  }
  retryCollection(collectionId: string): void {
    // (The failure shows in the Chart itself — a settled promise needs no toast.)
    void this.options.reloadCollection?.(collectionId).catch(() => undefined);
  }
  syncScopeOf(recordId: string) {
    return this.options.syncScopeOf?.(recordId);
  }
  tableCellText(
    tableId: string,
    rows: readonly string[],
    columns: readonly string[],
  ): string {
    return this.options.tableCellText?.(tableId, rows, columns) ?? "";
  }
  tableCellValues(
    tableId: string,
    rows: readonly string[],
    columns: readonly string[],
  ): readonly (readonly unknown[])[] {
    return this.options.tableCellValues?.(tableId, rows, columns) ?? [];
  }
  editTableCells(
    tableId: string,
    cells: readonly CatalogCellWrite[],
  ): CatalogTableCellsWrite {
    return (
      this.options.editTableCells?.(tableId, cells) ?? {
        ok: false,
        reason: "쓰기 없음",
        written: [],
        skipped: {},
      }
    );
  }
  tableColumnWidths(
    tableId: string,
  ): Readonly<Record<string, number>> | undefined {
    return this.options.tableColumnWidths?.(tableId);
  }
  tableColumnMenu(
    tableId: string,
    racKey: string,
  ): readonly CatalogColumnMenuItem[] {
    return this.options.tableColumnMenu?.(tableId, racKey) ?? [];
  }
  runTableColumnMenu(
    tableId: string,
    racKey: string,
    id: CatalogColumnMenuItemId,
  ): void {
    this.options.runTableColumnMenu?.(tableId, racKey, id);
  }
  dropTableColumn(
    tableId: string,
    fromKey: string,
    toKey: string,
    apply: boolean,
  ): boolean {
    return (
      this.options.dropTableColumn?.(tableId, fromKey, toKey, apply) ?? false
    );
  }
  tableColumnFilter(
    tableId: string,
    racKey: string,
  ): CatalogColumnFilterView | undefined {
    return this.options.tableColumnFilter?.(tableId, racKey);
  }
  setTableColumnFilter(
    tableId: string,
    racKey: string,
    condition: CatalogTableColumnFilter["condition"] | undefined,
  ): void {
    this.options.setTableColumnFilter?.(tableId, racKey, condition);
  }
  /** The Form a record's submit belongs to: itself, or the nearest Form around it. */
  private formOf(id: string): string | undefined {
    const root = this.options.root();
    if (!root) return undefined;
    for (
      let record = root.domInputs.get(id);
      record;
      record = record.parentId ? root.domInputs.get(record.parentId) : undefined
    )
      if (catalogTypeName(root, record) === "Form") return record.id;
    return undefined;
  }
  setRuntimeProps(id: string, next: Readonly<Record<string, unknown>>): void {
    if ("calendarView" in next) {
      const root = this.options.root(),
        owner = root?.domInputs.get(id);
      if (root && owner?.ruleId === "EventCalendar") {
        // (A view is the header's three controls — 2026-12-08: each takes its part.)
        const group = eventCalendarSelectedView(
          owner,
          (key) => root.domInputs.get(key),
          (n) => root.typeOf(n),
        );
        if (group.groupId) {
          const parts = eventCalendarViewParts(next.calendarView);
          this.setRuntimeProps(group.groupId, { value: parts.period });
          if (group.displayId)
            this.setRuntimeProps(group.displayId, {
              selectedKeys: [parts.list ? "list" : "grid"],
            });
          if (group.resourcesId)
            this.setRuntimeProps(group.resourcesId, {
              isSelected: parts.resources,
            });
          this.mirrorRuntimeProps(id, { calendarView: next.calendarView });
          this.touch(id);
        }
        return;
      }
    }
    if (next.referenceDate === "!today") {
      const owner = this.options.root()?.domInputs.get(id);
      next = {
        ...next,
        referenceDate: scheduleToday(owner?.props.timeZone),
      };
    }
    const patch = "value" in next ? this.committedValue(id, next) : next;
    // (A record is looked up only for a patch naming one of those props — ADR-287 R1's lookups.)
    const columnProps = TABLE_COLUMN_STATE_KEYS.some((prop) => prop in patch)
      ? this.tableColumnPropsOf(id)
      : [];
    if (columnProps.some((prop) => prop in patch)) {
      const rest: Record<string, unknown> = { ...patch };
      const routed: Record<string, unknown> = {};
      for (const prop of columnProps)
        if (prop in rest) {
          this.options.tableColumnState?.write(id, prop, rest[prop]);
          routed[prop] = this.options.tableColumnState?.read(id, prop);
          delete rest[prop];
        }
      // (A named state follows the table state a rule wrote — its value as written there.)
      this.mirrorRuntimeProps(id, routed);
      if (Object.keys(rest).length) this.setRuntimeProps(id, rest);
      return;
    }
    this.writeOverride(id, patch);
    this.forwardTemplateBound(id, patch);
    this.options.rememberRuntimeProps?.(id, patch);
    if ("sortDescriptor" in patch)
      this.options.sortTable?.(id, catalogTableSortOf(patch.sortDescriptor));
    if ("searchText" in patch) this.options.searchTable?.(id, patch.searchText);
    if ("treeBy" in patch) this.options.treeTable?.(id, patch.treeBy);
    if ("selectedKeys" in patch)
      this.options.chooseTableColumns?.(id, patch.selectedKeys);
    if ("value" in patch) this.pickPageSize(id, patch.value);
    if (patch.colorScheme === "light" || patch.colorScheme === "dark")
      this.options.colorScheme?.(patch.colorScheme);
    this.mirrorRuntimeProps(id, patch);
    this.touch(id);
  }

  private mirrorRuntimeProps(
    id: string,
    patch: Readonly<Record<string, unknown>>,
  ): void {
    // ADR-284 Phase 6 — a named state follows its prop when a rule writes it too (a capability's
    // `clearSelection`: RAC fires no `onSelectionChange` for a controlled change), so a value
    // condition reading it (Delete's `isDisabled`) sees the cleared selection.
    const graph = this.options.graph();
    const root = this.options.root();
    if (graph && root)
      for (const mirror of mirrorsOf(graph, root, id))
        if (mirror.prop in patch)
          this.deps.writeState?.({
            variableId: mirror.variableId,
            op: "set",
            value: normalizeImplicitStateValue(mirror.type, patch[mirror.prop]),
          });
  }
  /**
   * ADR-321 Decision 8 — a Slider's · Rating's written value is the one it shows (a rule's 「값 넣기
   * 2.5」 on whole steps is 3): the runtime value, the named state and the form read that number.
   */
  private committedValue(
    id: string,
    patch: Readonly<Record<string, unknown>>,
  ): Readonly<Record<string, unknown>> {
    const record = this.options.root()?.domInputs.get(id);
    const type = record ? catalogTypeName(this.options.root()!, record) : "";
    if (type === "Rating") {
      const readOnly = record!.props.isReadOnly === true;
      const value = catalogRatingValue(patch.value, readOnly);
      if (!Number.isInteger(value)) this.ratingModes.set(id, readOnly);
      return { ...patch, value };
    }
    if (type === "Slider" && typeof patch.value === "number")
      return {
        ...patch,
        value: catalogSliderRange({
          ...record!,
          props: { ...record!.props, value: patch.value },
        }).value,
      };
    return patch;
  }
  /** ADR-315 증분 4d — the props of a record that are the Table state's (none = not a Table · Column). */
  private tableColumnPropsOf(id: string): readonly string[] {
    if (!this.options.tableColumnState) return [];
    const type = this.options.root()?.domInputs.get(id)?.ruleId ?? "";
    return Object.hasOwn(TABLE_COLUMN_STATE_PROPS, type)
      ? TABLE_COLUMN_STATE_PROPS[type as keyof typeof TABLE_COLUMN_STATE_PROPS]
      : [];
  }
  /**
   * 2026-11-19 — a pick in a connected Pagination's 「Rows per page」 Select: its list's page size (the
   * Select is the Pagination's own child).
   */
  private pickPageSize(id: string, value: unknown): void {
    const root = this.options.root();
    const record = root?.domInputs.get(id);
    if (!root || !record || catalogTypeName(root, record) !== "Select") return;
    const parent = record.parentId
      ? root.domInputs.get(record.parentId)
      : undefined;
    if (!parent || catalogTypeName(root, parent) !== "Pagination") return;
    const source = root.runtime.graph.getEntry(parent.sourceId as never);
    const listId = source?.kind === "node" ? source.pagesOf : undefined;
    const size = Number(value);
    if (!listId || !Number.isInteger(size) || size < 1) return;
    this.options.setPageSize?.(listId, size).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`[interactions] rows per page ${size} 실패 — ${message}`);
    });
  }
  /** One record's runtime props over its declarations (what `overrideOf` reads back). */
  private writeOverride(
    id: string,
    patch: Readonly<Record<string, unknown>>,
  ): void {
    // (One lookup of the record — ADR-287 R1's count.)
    const record = this.options.root()?.domInputs.get(id);
    const props = record?.props as
      Readonly<Record<string, unknown>> | undefined;
    // (`staysOnPage` props keep the record's id.)
    const shared = catalogLayoutStateKey(this.options.graph(), id, record);
    if (shared !== id) this.keepsLayoutState = true;
    for (const [prop, value] of Object.entries(patch)) {
      const key =
        shared !== id && this.staysOnPage(record!, prop) ? id : shared;
      this.declaredAt.set(key, {
        ...this.declaredAt.get(key),
        [prop]: declaredKey(props?.[prop]),
      });
      this.propOverrides.set(
        key,
        mergePatch(this.propOverrides.get(key), { [prop]: value }),
      );
    }
  }
  /**
   * What a page change resets: an open overlay, a form's errors, and what the session holds per
   * record (a table's sort · search · shown columns, a Pagination's page size) — carried alone, the control would
   * show a value its rows do not follow.
   */
  private staysOnPage(record: CatalogConsumerNode, prop: string): boolean {
    if (PAGE_RUNTIME_PROPS.has(prop)) return true;
    // (A column chooser's Menu: its selection is its page's Table columns.)
    if (prop === "selectedKeys" || prop === "disabledKeys") {
      const inputs = this.options.root()?.domInputs;
      const graph = this.options.graph();
      return (
        record.ruleId === "Menu" &&
        !!inputs &&
        !!graph &&
        !!catalogChooserTableOf(inputs, graph, record.id)
      );
    }
    if (prop !== "value" || record.ruleId !== "Select") return false;
    const parent = this.options.root()?.domInputs.get(record.parentId ?? "");
    return parent?.ruleId === "Pagination";
  }
  /**
   * ADR-287 R1 — a composite's display prop that its template binds into a part (Meter
   * `Label.children: "{label}"`) reaches that part. The resolver binds `{label}` in the document
   * projection, so the receiver's own override leaves the part's text as authored; the part record
   * whose template prop is the whole `{key}` takes the same runtime value. Only the receiver's own
   * template tree (its collapsed template roots) binds its props — a nested origin's parts bind that
   * origin's. The document is not written.
   */
  private forwardTemplateBound(
    id: string,
    patch: Readonly<Record<string, unknown>>,
  ): void {
    const root = this.options.root();
    const graph = this.options.graph();
    const record = root?.domInputs.get(id);
    if (!root || !graph || !record?.collapsedSourceIds?.length) return;
    const keys = Object.keys(patch).filter((key) => key !== "style");
    if (!keys.length) return;
    // (The template tree first: a write no part binds — a list's `selectedKeys`, a field's `value`
    //  on every keystroke — walks no records. Only then the record subtree, every level: an own
    //  template node can sit under another origin's record — a nested instance's slot fill.)
    const templates = graph.library.templates;
    const own = new Set<string>();
    const bindings = new Map<string, [prop: string, key: string][]>();
    const collect = (templateId: string) => {
      const template = templates.get(templateId as never);
      if (!template || own.has(templateId)) return;
      own.add(templateId);
      for (const [prop, raw] of Object.entries(template.props ?? {})) {
        const bound =
          typeof raw === "string"
            ? WHOLE_TEMPLATE_BINDING.exec(raw)?.[1]
            : undefined;
        if (bound && keys.includes(bound))
          bindings.set(templateId, [
            ...(bindings.get(templateId) ?? []),
            [prop, bound],
          ]);
      }
      template.children.forEach(collect);
    };
    record.collapsedSourceIds.forEach(collect);
    if (!bindings.size) return;
    const visit = (recordId: string) => {
      for (const childId of root.domInputs.get(recordId)?.children ?? []) {
        const bound = bindings.get(root.domInputs.get(childId)?.sourceId ?? "");
        if (bound) {
          this.writeOverride(
            childId,
            Object.fromEntries(bound.map(([prop, key]) => [prop, patch[key]])),
          );
          this.touch(childId);
        }
        visit(childId);
      }
    };
    visit(id);
  }
  /** The record's runtime props still standing over their declarations. */
  overrideOf(id: string) {
    if (!this.keepsLayoutState && !this.propOverrides.has(id)) return undefined;
    const record = this.options.root()?.domInputs.get(id);
    const key = catalogLayoutStateKey(this.options.graph(), id, record);
    const shared = this.standing(key, record);
    const page = key === id ? undefined : this.standing(id, record);
    if (!shared || !page) return shared ?? page;
    let merged = this.merged.get(page);
    if (merged?.shared !== shared)
      this.merged.set(
        page,
        (merged = { shared, value: { ...shared, ...page } }),
      );
    return merged.value;
  }
  private standing(key: string, record: CatalogConsumerNode | undefined) {
    const override = this.propOverrides.get(key);
    if (!override) return undefined;
    const props = record?.props as
      Readonly<Record<string, unknown>> | undefined;
    const declared = this.declaredAt.get(key) ?? {};
    let current: Record<string, unknown> | undefined;
    for (const prop of Object.keys(override)) {
      if (prop === "style" || declared[prop] === declaredKey(props?.[prop]))
        continue;
      current ??= { ...override };
      delete current[prop];
    }
    if (!current) return override;
    if (Object.keys(current).length) this.propOverrides.set(key, current);
    else this.propOverrides.delete(key);
    return Object.keys(current).length ? current : undefined;
  }
  subscribe(id: string, notify: () => void) {
    let set = this.listeners.get(id);
    if (!set) this.listeners.set(id, (set = new Set()));
    set.add(notify);
    return () => {
      set.delete(notify);
    };
  }
}

/** A template prop that is one whole `{key}` binding (the resolver's `WHOLE_TEMPLATE_BINDING`). */
const WHOLE_TEMPLATE_BINDING = /^\{([a-zA-Z][a-zA-Z0-9_-]*)\}$/;

/** Runtime props a page change resets (`staysOnPage`). */
const PAGE_RUNTIME_PROPS: ReadonlySet<string> = new Set([
  "isOpen",
  "validationErrors",
  "sortDescriptor",
  "searchText",
]);

/** A declared prop value as a comparable key (absent = its own key). */

function declaredKey(value: unknown): string {
  return value === undefined ? "\u0000absent" : JSON.stringify(value);
}

function warn(rule: InteractionRule, reason: string): void {
  console.warn(
    `[interactions] 규칙 ${rule.id} (${rule.trigger}) 실행 실패 — ${reason}`,
  );
}
