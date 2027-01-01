import type { CatalogApiEnvironment } from "./catalogData";
import { aggregateReadsUnit } from "../../collections/fieldMeaning";
import {
  eventCalendarOwnerOf,
  eventCalendarSelectedView,
} from "./eventCalendarSource";
import {
  isPagesSystemCollection,
  PAGES_CELLS_REFUSED,
  PAGES_ROWS_REFUSED,
  pagesSystemFieldOf,
} from "../document/pagesSystem";
import {
  CatalogPagesIncompleteError,
  CatalogPagesOverCapError,
  catalogCompletePages,
} from "./wholePages";
import type { ScheduleRuntimeReader } from "./eventCalendarQuery";
import type { DataBindingRef } from "../document/types";
import { RESIZABLE_PANEL_TYPE } from "./resizablePanels";
import {
  catalogResizableRemembered,
  catalogStoreResizablePanels,
  catalogStoredResizablePanels,
} from "./resizableStorage";
import { catalogLayoutStateKey } from "./pageLayout";
import {
  createCatalogTableController,
  type CatalogTableController,
  type CatalogTableHost,
} from "./catalogTableController";
import { CATALOG_NO_TABLE_STATE } from "./tableState";
import { CATALOG_NO_VIEW_QUERY } from "./viewQuery";
import {
  CATALOG_GROUP_ROW_COUNT,
  catalogTableGroupKey,
  catalogTableStateRowSlices,
  type CatalogRowSlices,
  type CatalogTreeIssue,
} from "./tableRowSlices";
import {
  catalogRowGroupLevelView,
  catalogRowTotalsView,
  catalogTableGroupedQueries,
} from "./tableGroupQuery";
import {
  parseRuleValueRef,
  type RuleItemReferences,
} from "../../interactions/valueRef";
import { fieldReferenceOf } from "../../collections/fieldReference";
import { isPageField } from "../../collections/pageField";
import { referenceCellFields } from "../../collections/referenceCells";
import { resolveField } from "../../collections/resolveBoundCollection";
import {
  activeHierarchy,
  bindsHierarchy,
  boundHierarchy,
  collectionHierarchies,
  type CollectionHierarchy,
} from "../../collections/hierarchy";
import { isInputVariable } from "../document/componentEvents";
import { componentInstancePath } from "./componentBoundaries";
import { resolveInputVariableAt } from "./inputVariable";
import type { CatalogGraph } from "../document/graph";
import {
  catalogRowDisplaySize,
  type BreakpointName,
  type CatalogLibrary,
  type CatalogRowDisplay,
  type CollectionEntry,
  type EntryId,
  type NodeEntry,
  type ViewCondition,
  type ViewConditionGroup,
} from "../document/types";
import type {
  CatalogBoundRow,
  CatalogBoundRows,
  CatalogRowWindow,
} from "../resolution/resolver";
import { definitionTypeName } from "../commands/context";
import {
  catalogPreviewSnapshotView,
  parseCatalogPreviewData,
  parseCatalogPreviewDesignSystem,
  type CatalogPreviewDesignSystemMessage,
  parseCatalogPreviewView,
  type CatalogPreviewSnapshotRequest,
} from "../preview/protocol";
import {
  CatalogPreviewReceiver,
  type CatalogPreviewReceipt,
} from "../preview/receiver";
import {
  CatalogCompositionRoot,
  type CatalogRootOptions,
} from "./compositionRoot";
import { CatalogRuntime } from "./controller";
import type { CatalogThemeState } from "./theme";
import {
  catalogBoundRows,
  catalogRowListMeta,
  catalogRowMatchesQuery,
  dataCollectionIdOf,
} from "./dataBinding";
import {
  catalogEndpointDeclaresPages,
  catalogEndpointDeclaresTotal,
  catalogEndpointInfersNextPage,
} from "./endpointEnd";
import { COLLECTION_ROW_PROJECTION_WINDOW_LIMIT } from "../../collections/resolveCollectionItems";
import {
  rowBatchValueIsPlain,
  splitRowBatch,
} from "../../collections/view/rowBatch";
import { executionModeOf } from "../../collections/executionPolicy";
import {
  catalogBindingQuery,
  catalogCountOnlyView,
  catalogCountlessViews,
  catalogRowBatchOf,
  catalogRowBatchQuery,
  catalogRowQueryResolve,
  catalogRowQueryKey,
  catalogViewReadsOuterRow,
  catalogViewReferences,
  type CatalogRowBatch,
  type CatalogRowQuery,
} from "./viewQuery";
import { isDerivedField } from "../../collections/derivedField";
import { onFormulaEngineLoaded } from "../../collections/formula/engine";
import { onThemeLaddersLoaded } from "./themeLadders";
import { onIconDataRefuted } from "@composition/rendering";
import { setDesignSystemBundleCss } from "../designSystem/bundleCss";
import {
  libraryScope,
  notifyDesignSystemCurrent,
  onDesignSystemPrepared,
  prepareDesignSystemLibrary,
} from "../designSystem/library";
import { onSystemColorSchemeChange } from "./theme";
import {
  endpointUrlKeys,
  serializeViewQueries,
  viewQueryLimits,
  VIEW_LOCAL_LOAD_CAP,
  type SerializationWarning,
  type SerializedKeyRows,
  type SerializedViewQuery,
} from "../../collections/view/serialize";
import {
  viewFacetRequestQueries,
  viewRunReferences,
  viewRunSchema,
  viewSchemaAt,
  viewTargetMatch,
} from "../../collections/view/evaluate";
import { withComputedCells } from "../../collections/formula/compute";

import type { CatalogTableSort } from "./tableSort";
import type {
  CatalogLoadingState,
  CatalogViewResultMeta,
} from "../resolution/resolver";
import { type CollectionDataSource } from "../../collections/resolveCollectionItems";
import { resolveScheduleTimeZone } from "../../collections/scheduleTimeZone";
import {
  SCHEDULE_DAY_MS,
  scheduleWallDay,
  scheduleWallDayStart,
  scheduleWallOf,
} from "../../collections/scheduleSpan";
import { sessionNow } from "../../collections/sessionClock";
import { type DispatchDeps } from "../../interactions/dispatcher";
import {
  createRuntimeState,
  type RuntimeKeyValueStorage,
  type RuntimeScope,
  type RuntimeStateHandle,
} from "../../state/runtimeState";
import { type VariableDef } from "../../state/variable.types";
import {
  type ApiEndpointDefinition,
  type CollectionDataServices,
} from "../../types/collection.types";
import {
  CATALOG_PARAMS_ROOT,
  catalogBindingKey,
  catalogRuntimeVariables,
  type CatalogStateSource,
} from "./stateTemplate";
import {
  catalogNotFoundPage,
  resolveCatalogRoute,
} from "./catalogPreviewRoute";
import type { LayoutEngineAPI } from "./layoutEngine";
import {
  createCollectionEndpointExecutor,
  createCollectionEndpointSubmitter,
  ENDPOINT_LOAD_ARGUMENTS,
  endpointReadsTemplate,
  endpointRequestKey,
  loadCollectionEndpoint,
  loadCollectionFacet,
  type IntakeCollections,
} from "../../collections/executeCollectionEndpoint";
import { getItemKey } from "../../collections/resolveCollectionItems";
import {
  CATALOG_GROUP_REQUESTS_AT_ONCE,
  catalogRequestSlots,
  readTreeWhole,
  reservedTopOf,
  TREE_LOCAL_LOAD_REQUEST_CAP,
  withAskedParent,
  type TreeWalkFailure,
} from "../../collections/wholeTree";
import {
  cursorHasPlace,
  endpointAnswerComplete,
  endpointAnswersByParent,
  endpointPageRequest,
} from "../../collections/wholeRead";

import {
  type CatalogTableSortItem,
  type CatalogTableState,
} from "./tableState";

import {
  catalogOwnFieldSlices,
  catalogRowsReadCells,
  catalogRowSlicesView,
  catalogTableSliceServable,
  type CatalogTableRowService,
  catalogTableStateQueries,
  CATALOG_BODY_FORMAT,
} from "./tableStateQuery";
import type { CatalogListPosition } from "../../interactions/dispatcher";
import { CATALOG_FILTER_TREE_ID } from "./filterScope";
import { catalogPathQuery, catalogPathWithQuery } from "./filterAddress";
import type { CatalogFilterAddress } from "./filterScopeSession";

/** ADR-320 — a scope tree with no condition (a scope started · cleared to nothing — no chip). */
const CATALOG_EMPTY_FILTER_TREE = {
  id: CATALOG_FILTER_TREE_ID,
  op: "and" as const,
  items: [],
};
import { catalogRuntimeData, type CatalogRuntimeData } from "./catalogData";
import { normalizeRows } from "../../collections/intake/normalizeRows";
import {
  createCollectionStore,
  type CollectionStore,
  levelKey,
  overlayRows,
  type ListKey,
  type OverlayShape,
  type RequestKey,
  type RowKey,
  type StorePosition,
} from "./collectionStore";
import { featureReady } from "../scope/featureSlots";
import type { CatalogFilterScopeChange } from "./filterScopeSession";
import { intakeQueryItems } from "../../collections/intake/queryItems";
import { coerceDateText } from "../../state/dateValueEditing";
import {
  CollectionSaver,
  type SaveResult,
  type SaveScope,
} from "./collectionSave";
import { collectionSaveReasonText } from "./collectionSaveText";
import { catalogSiteLanguage } from "../document/templateLocalizedProps";
import { CATALOG_CHANGES_ROOT } from "./stateTemplate";
import {
  cascaderBranchKeys,
  cascaderFieldKey,
  cascaderLevelHierarchy,
  cascaderLoadsLevels,
  collectionRowKeyOf,
  correctCascaderSelection,
  ROW_KEY_FIELDS,
  type CatalogCascaderLevels,
  type CatalogCascaderLevelState,
} from "./cascaderLevels";
import { catalogGroupExpansion } from "./groupSelection";

/**
 * The Preview's data services: the API endpoints only (bound collections draw their rows through
 * the root, not this context) — the old Preview's `createCollectionSnapshotServices` endpoint half.
 */
export function catalogPreviewDataServices(
  endpoints: ApiEndpointDefinition[],
  collections: IntakeCollections = [],
): CollectionDataServices {
  return {
    apiEndpointService: {
      getApiEndpoints: () => endpoints,
      executeApiEndpoint: createCollectionEndpointExecutor(
        endpoints,
        collections,
      ),
      submitApiEndpoint: createCollectionEndpointSubmitter(
        endpoints,
        collections,
      ),
    },
  };
}

/** The fields an item's key is read from (`getItemKey`) — an `update` never changes them. */
const ITEM_KEY_FIELDS = ROW_KEY_FIELDS;

/**
 * One `useListData` · `useTreeData` operation a rule ran on a collection (the Preview session's
 * record). `parent` · `toParent` are the tree's (`insert(parentKey, …)` · `move(key, toParentKey, …)`
 * — `null` / absent = the top level).
 */
type InsertParent = import("./collectionStore").InsertParent;

type CatalogItemEdit =
  | {
      kind: "append";
      item: Record<string, unknown>;
      parent?: string | null;
      insertParent?: InsertParent;
    }
  | {
      kind: "insert";
      at: CatalogListPosition;
      item: Record<string, unknown>;
      parent?: string | null;
    }
  | { kind: "update"; key: string; patch: Record<string, unknown> }
  /** ADR-317 — several items' fields at once (a paste · a fill): one record, one key each. */
  | {
      kind: "updateMany";
      patches: readonly { key: string; patch: Record<string, unknown> }[];
      storeKeys?: boolean;
    }
  | { kind: "remove"; keys: readonly string[] | "all"; storeKeys?: boolean }
  | {
      kind: "move";
      keys: readonly string[];
      to: Exclude<CatalogListPosition, "start">;
      toParent?: string | null;
      /** ADR-351 — a flat hierarchy's new parent, written with the move. */
      values?: readonly { key: string; patch: Record<string, unknown> }[];
    };

type CatalogItems = readonly Record<string, unknown>[];
const COMPUTED_PARENT_REFUSED = "계산 필드로 만든 계층이라 부모를 쓸 수 없다";

/**
 * ADR-324 — a save status's words for the row's mark: the reason, the fields' messages, and a
 * conflict's server values of the changed fields (사용자 결정 4 — mine and the server's together).
 */
function saveNote(
  saved: NonNullable<ReturnType<CollectionSaver["rowState"]>>,
  fields: readonly string[],
  language: string,
): string {
  const parts = [
    collectionSaveReasonText(saved.reason, saved.detail, language),
  ];
  for (const [field, messages] of Object.entries(saved.errors ?? {}))
    parts.push(`${field}: ${messages.join(", ")}`);
  if (saved.status === "conflict" && saved.server)
    for (const field of fields)
      parts.push(`${field} = ${JSON.stringify(saved.server[field] ?? null)}`);
  return parts.join(" · ");
}

/** ADR-317 Phase 4 — a row's edit status shown (「Edit marks」): new or changed, its changed fields. */
export interface CatalogRowEditMark {
  /**
   * ADR-324 — a 「모아서 저장」 row's save status too: `conflict` (another user changed it),
   * `failed` (the save was refused · not sent), `pending` (its result is not known yet),
   * `unlinked` (saved, its server row to be chosen).
   */
  readonly status: CatalogRowEditStatus;
  readonly fields: readonly string[];
  /** ADR-324 — what the status says beyond its name (the server's values · the field messages). */
  readonly note?: string;
}
export type CatalogRowEditStatus =
  "new" | "dirty" | "conflict" | "failed" | "pending" | "unlinked";

/** ADR-317 — why a cell of a several-item write was not written (`updateMany`). */
export type CatalogItemsWriteSkip =
  "missing" | "keyField" | CatalogFieldRefusal;
/** Why a field is not written (`itemFields`) — `system`: a Pages row's own column (ADR-337 rule 3). */
type CatalogFieldRefusal = "unread" | "computed" | "unknown" | "system";
/** ADR-317 — a several-item write's result: the cells written (by item key, field key) and the rest counted. */
export interface CatalogItemsWrite {
  readonly ok: boolean;
  readonly reason?: string;
  readonly written: readonly { readonly key: string; readonly field: string }[];
  readonly skipped: Partial<Record<CatalogItemsWriteSkip, number>>;
  /** ADR-317 Phase 4 — the edit's number (none written = none): a save of it sends these cells. */
  readonly seq?: number;
}

/**
 * ADR-342 §4.3 — an aggregate as the slice judgment reads it: its function, or with the hierarchy
 * scope it reads and the mark that it is over a quantity of a paired unit.
 */
function servedAggregateOf(entry: {
  readonly fn: string;
  readonly field?: Parameters<typeof aggregateReadsUnit>[0];
  readonly fields?: Parameters<typeof aggregateReadsUnit>[1];
  readonly tree?: string;
}): string | { fn: string; tree?: string; unit?: true } {
  const unit = aggregateReadsUnit(entry.field, entry.fields, entry.fn);
  return entry.tree || unit
    ? {
        fn: entry.fn,
        ...(entry.tree ? { tree: entry.tree } : {}),
        ...(unit ? { unit: true as const } : {}),
      }
    : entry.fn;
}

/** ADR-317 사용자 결정 8 — the fields an `update` did not write: their values were not readable. */
const catalogUnreadReason = (fields: readonly string[]) =>
  `읽을 수 없는 값이라 쓰지 않음: ${fields.join(", ")}`;

const itemKey = (
  item: Record<string, unknown>,
  index: number,
  keyField?: string,
) => getItemKey(item, index, keyField ? { value: keyField } : undefined);

/** An item's child items (`useTreeData.getChildren` — the binding's children field), else none. */
function childItemsOf(
  item: Record<string, unknown>,
  childrenKey: string | undefined,
): CatalogItems | undefined {
  const children = childrenKey ? item[childrenKey] : undefined;
  return Array.isArray(children)
    ? children.filter(
        (child): child is Record<string, unknown> =>
          !!child && typeof child === "object",
      )
    : undefined;
}

/**
 * ADR-325 — a shown item as an edit finds it: its key as the bound components read it and its
 * store key (the collection's key field's value, else its place), and the row itself.
 */
interface CatalogShownItem {
  readonly key: RowKey;
  readonly row: Record<string, unknown>;
  /** The store key of the level's parent (`null` = the top level). */
  readonly parent: RowKey | null;
}

export interface CatalogPreviewSessionOptions {
  /** Ask the Builder for a snapshot (`window.parent.postMessage(request, origin)`). */
  requestSnapshot: (request: CatalogPreviewSnapshotRequest) => void;
  /**
   * ADR-284 Decision 11 — the variables' current values for the Builder (`CATALOG_STATE_VALUES`):
   * a filter connection's detail reads what the running Preview holds, not the defaults.
   */
  reportState?: (values: Readonly<Record<string, unknown>>) => void;
  engine: () => LayoutEngineAPI;
  viewport: { width: number; height: number };
  locale?: string;
  /** The graph's theme (the Builder's rule); installed and shown when its key changes. */
  theme?: (graph: CatalogGraph) => CatalogThemeState;
  /** Show a theme: the DOM's CSS variables, color mode and base typography. */
  applyTheme?: (state: CatalogThemeState) => void;
  root?: Omit<CatalogRootOptions, "colorMode" | "rows" | "state">;
  /** Where persisted project variable values live (default `localStorage`; `null` = nowhere). */
  stateStorage?: RuntimeKeyValueStorage | null;
  /**
   * ADR-315 사용자 결정 1 — where a Table with 「Remember state」 keeps its state (a published app:
   * the browser's `localStorage`). Absent · `null` = nowhere — the Builder's Preview never keeps
   * it (a design check does not start from an earlier session's sort).
   */
  tableStateStorage?: RuntimeKeyValueStorage | null;
  /**
   * ADR-320 Phase 5 (사용자 결정 5) — the app's address carries each filter bar's tree (`?f.<bar>=…`
   * after the hash path — `filterAddress`). Publish only; the Builder's Preview has no address.
   */
  addressFilters?: boolean;
  /**
   * A published app — no Builder sends API rows (`CATALOG_DATA`) or runs the collections' execution
   * policy, so the session does both: every collection an endpoint fills loads by its policy (none ·
   * `auto` = on open, `interval` = on open and each period, `manual` = a rule's `reload` only), and
   * shows what was loaded — never its design sample rows (`catalogRuntimeData` `standalone`).
   * Absent = the Builder's Preview: the Builder loads a plain endpoint, the session only the ones
   * whose request is its own (a template · a cursor · a view).
   * **Why (2026-11-26 live)**: Publish sent 0 requests for a plain endpoint (also with 「Auto」) and
   * showed the sample rows.
   */
  standalone?: boolean;
  /** ADR-356 — a delivered folder's environment file: the API servers' addresses by key. */
  environment?: CatalogApiEnvironment;
}
/** ADR-315 Phase 5 증분 5g — a pinned rows' answer's key: the Table node and its pins. */
const pinAnswerKey = (
  nodeId: string,
  pins: { readonly top: readonly string[]; readonly bottom: readonly string[] },
) => `${nodeId}\u0000${JSON.stringify([pins.top, pins.bottom])}`;
/** ADR-342 §4.7 — what `loadedTreeFields` holds for rows that are a whole hierarchy's every level. */
const TREE_WHOLE_ROWS = "\u0000whole";
/** ADR-320 · ADR-342 — why a view that runs here could not read every row. */
export type CatalogViewFailure =
  "cursorUnsendable" | "noProgress" | TreeWalkFailure;
/** A Table state without its sort (a Table its server sorts — the rows keep the server's order). */
function withoutSort(state: CatalogTableState): CatalogTableState | undefined {
  if (!state.sort) return state === CATALOG_NO_TABLE_STATE ? undefined : state;
  const { sort: _sort, ...rest } = state;
  return Object.keys(rest).length ? rest : undefined;
}

/** ADR-338 — the list of the rows a collection's references read (`syncReferenceList`). */
const REFERENCE_LIST: ListKey = "reference";
const NO_CELL_KEYS: ReadonlySet<string> = new Set();

type CatalogFilterScopeListener = (change: CatalogFilterScopeChange) => void;

/**
 * ADR-248 4e-6 Preview: the iframe's catalog session. The replica graph comes from the Builder's
 * snapshot and deltas (`CatalogPreviewReceiver` — stale and gapped messages never apply); a read
 * only runtime and a composition root over it take each delta as a `sync` step, so the DOM binding
 * reads the records the Builder's root reads; bound collections draw the rows of the collections
 * the Builder sends (`CATALOG_DATA`). `{{ name }}` shows the runtime values of the variables
 * (ADR-214 value model — the shared runtime state: page values reset on entering the page, element
 * values per drawn record, persisted project values); a `setState` rule writes them. The page shown
 * follows the Builder's page until the Preview navigates. A theme change (a delta touching the theme) builds a new root in the new
 * theme, as the Builder's workspace does.
 */
export class CatalogPreviewSession {
  private readonly receiver: CatalogPreviewReceiver;
  private runtime: CatalogRuntime | undefined;
  private currentRoot: CatalogCompositionRoot | undefined;
  private calendarQuery?: typeof import("./eventCalendarQuery");
  private calendarQueryLoad?: Promise<void>;
  private readScheduleRuntime?: ScheduleRuntimeReader;
  private disposed = false;
  private readonly stopRuntimeSubscriptions: (() => void)[] = [];

  private themeKey: string | undefined;
  private colorMode: "light" | "dark" | undefined;
  /** The editor's breakpoint (`CATALOG_VIEW`): the root resolves the responsive layers at it. */
  private breakpoint: BreakpointName = "desktop";
  private shownPage: EntryId<"page"> | undefined;
  /** The editor's page a snapshot carried (ADR-307 후속 — the first root is built at it). */
  private snapshotPage: EntryId<"page"> | undefined;
  /**
   * ADR-286 — the API rows the Builder sends (`CATALOG_DATA`, by collection id): the document's
   * collections (`catalogRuntimeData`) show them. Never the document.
   */
  private runtimeRows = new Map<string, Record<string, unknown>[]>();
  /** ADR-351 Decision 7 — the ones the Builder knows to be every row (`runtimeWhole`). */
  private readonly builderWhole = new Set<string>();
  /** The document's collections with the Builder's API rows: bound collections draw from them. */
  get collections(): readonly CollectionDataSource[] {
    return this.data().collections;
  }
  private data(): CatalogRuntimeData {
    const graph = this.receiver.graph;
    return graph
      ? catalogRuntimeData(graph, this.runtimeRows, {
          standalone: this.options.standalone,
          environment: this.options.environment,
        })
      : { collections: [], apiEndpoints: [], variables: [] };
  }
  /**
   * ADR-325 — each collection's runtime store (`collectionStore.ts`): the rows the server · the
   * Builder · the author gave, each request's key list, and the changes the rules made (ADR-281
   * user decision 3 — session state, the author's data never sees it). What a list shows is its
   * rows with the changes laid over them; a load never drops a change.
   */
  private readonly stores = new Map<string, CollectionStore>();
  /**
   * ADR-324 — the 「모아서 저장」 collections' saves (the requests, their answers judged row by
   * row, each row's save status).
   */
  private readonly saver = new CollectionSaver({
    language: () => this.siteLanguage(),
    saveSettings: (collectionId) => this.saveSettingsOf(collectionId),
    collection: (collectionId) =>
      this.collections.find((item) => item.id === collectionId) as never,
    store: (collectionId) => this.stores.get(collectionId),
    endpoint: (endpointId) => {
      const raw = endpointId.startsWith("data:endpoint:")
        ? endpointId.slice("data:endpoint:".length)
        : endpointId;
      return this.endpoints.find((item) => item.id === raw);
    },
    templateFor: (collectionId) => this.endpointTemplateFor(collectionId),
    intake: (collectionId, items) => {
      const intake = intakeQueryItems(
        items,
        this.collections.find((item) => item.id === collectionId),
      );
      return (Array.isArray(intake) ? intake : [intake]).filter(
        (item): item is Record<string, unknown> =>
          !!item && typeof item === "object",
      );
    },
    storeKeys: (collectionId, keys) => {
      const index = this.shownIndex(collectionId);
      return keys.map((key) => index.get(key)?.key ?? key);
    },
    nextAt: () => (this.requestSeq += 1),
    reload: (collectionId) => this.reload(collectionId, "idle"),
    wholeComplete: (collectionId) => this.wholeComplete(collectionId),
    refresh: (collectionId) => {
      const errors = [
        ...(this.currentRoot?.refreshRows(
          new Set([`data:collection:${collectionId}`]),
        ) ?? []),
        ...this.refreshChangesReaders(collectionId),
      ];
      if (errors.length) console.error("[CatalogPreview] save:", ...errors);
      this.changed();
    },
  });
  /** ADR-325 — the session's request · save-answer sequence (a later one's values win). */
  private requestSeq = 0;
  /** ADR-325 — the requests in flight by their sequence (a remove's trace waits for the earlier ones). */
  private readonly inFlight = new Set<number>();
  /**
   * ADR-325 — the list a collection's own load shows (`useAsyncList` — `reload` · `loadMore`), by
   * collection id: it stands for the Builder's API rows until the Builder sends other ones.
   */
  private readonly mainLists = new Map<string, ListKey>();
  /** The Builder's · the author's rows each store took last (another array is another answer). */
  private readonly sourceRows = new Map<string, readonly unknown[]>();
  /** The Builder's rows' text each store took last (the same text again is no newer answer). */
  private readonly sourceSignatures = new Map<string, string | undefined>();
  /** The rows a list showed last, by collection + list — again while its revision and shape hold. */
  private readonly shownCache = new Map<
    string,
    {
      revision: string;
      shape: string;
      rows: readonly Record<string, unknown>[];
    }
  >();
  /**
   * ADR-325 Decision 6 — a collection read by views of other conditions the server takes: each
   * view's own request and list, by collection id and view key (`bindingViews`). None while the
   * collection's whole rows are here (`wholeComplete` — the views run on them).
   */
  private readonly viewLists = new Map<string, Map<string, CatalogViewList>>();
  /**
   * ADR-338 사용자 결정 5 — the whole rows of a collection that reference fields point at, apart from
   * its own list (`syncReferenceList`): that one holds what its own readers ask for — a page, a
   * view's answer, a search's — and neither changes the other. Absent = the own list is the whole.
   */
  private readonly referenceLists = new Map<
    string,
    {
      readonly requestKey: string;
      readonly controller: AbortController;
      /** The answer its rows are (a request replacing another keeps showing the one before it). */
      listed?: RequestKey;
      partial?: boolean;
    }
  >();
  /** ADR-325 — the views' requests, a few at a time (`CATALOG_GROUP_REQUESTS_AT_ONCE`). */
  private readonly viewRequests = catalogRequestSlots(
    CATALOG_GROUP_REQUESTS_AT_ONCE,
  );
  /** ADR-325 — the view list each bound list shows (by display window key — its 「더 보기」 pages it). */
  private readonly ownerViews = new Map<string, string>();
  /** ADR-325 — collections whose own list was loaded without a view (its rows are the whole query). */
  private readonly viewlessLoads = new Set<string>();
  /** The collections whose own load asked for part of the rows (a condition · groups · a level). */
  private readonly narrowedLoads = new Set<string>();
  /** ADR-317 Phase 4 — the last edit's number (the session's, rising — one per edit, a several-cell write too). */
  private editCount = 0;
  /**
   * ADR-310 Decision 10 「더 보기」 — each bound list's display window (the rows its DOM lays out),
   * by collection id + the bound node: it starts at the projection window and grows by one window
   * when the list's end is seen (`showMore`). A reload · filter · sort starts it over.
   */
  private readonly displayWindows = new Map<string, number>();
  /**
   * A virtual-scrolled Table's row window (2026-11-19) — where its record rows start, by the bound
   * node's resolved identity (`instancePath::nodeId`). Its other rows are keyed Rows without content
   * in the DOM; one of those drawn moves the window (`showRows`). Absent = it starts at the first row.
   */
  private readonly rowWindows = new Map<string, CatalogRowWindow>();
  /** The rows last reported in view and not yet read (`showRows`), by owner. */
  private readonly rowsAsked = new Map<
    string,
    { first: number; last: number; total: number; ahead: number }
  >();
  /** The rows last reported in view (`showRows`), by owner — what a staged window holds. */
  private readonly rowsSeen = new Map<
    string,
    { first: number; last: number }
  >();
  /**
   * ADR-315 Phase 3 — the windows cut to the rows in view until the frame paints
   * (`stageRowWindows`), by owner; `turn` tells the latest staging from one a later keystroke
   * replaced.
   */
  private readonly stagedRowWindows = new Map<
    string,
    CatalogRowWindow & { readonly turn: number }
  >();
  private stagedTurn = 0;
  /** The lists whose last delivered rows stopped at their window with more rows loaded (by window key). */
  private readonly windowsCut = new Set<string>();
  /**
   * ADR-310 Phase 7 (Decision 12) — each paged list's query unit (collection + list node, the
   * display window's key): its page, and for a remote collection its own loaded items · total ·
   * cursors · request — a page list's answer never changes the collection's loaded items (the
   * 「더 보기」 lists').
   */
  private readonly pageUnits = new Map<string, CatalogPageUnit>();
  /** The Paginations that page each list (they re-resolve on a page change). */
  private readonly paginationsOf = new Map<string, Set<string>>();
  /** The Builder's API items last received, by collection id (a change drops a reload's). */
  private readonly receivedItems = new Map<string, string>();
  /** The project's API endpoints (each query endpoint names the collection it fills). */
  private get endpoints(): readonly ApiEndpointDefinition[] {
    return this.data().apiEndpoints;
  }
  /**
   * The URL each collection was last loaded from — a query endpoint whose path · query read
   * `{{ params.id }}` loads again only when the shown path gives another URL (`loadRouted`).
   */
  private readonly loadedUrls = new Map<string, string>();
  /**
   * `useAsyncList`'s load arguments by collection id — `cursor` (the next page the last load
   * gave), `filterText` (`setFilterText`), `sortDescriptor` (a bound Table's sort): what the query
   * endpoint's templates read.
   */
  private readonly loadArguments = new Map<
    string,
    { cursor?: string; filterText?: string; sortDescriptor?: CatalogTableSort }
  >();
  /** Each collection's latest load — an older one's answer is dropped (the newer text wins). */
  private readonly loadSequence = new Map<string, number>();
  /** Each collection's load in flight — a newer load aborts it (`useAsyncList` `signal`). */
  private readonly loadControllers = new Map<string, AbortController>();
  /**
   * ADR-284 Decision 3 — the total the server gave for a collection's current query (its whole
   * count, `responseMapping.totalPath`); absent = not known. A new query drops it.
   */
  private readonly loadTotals = new Map<string, number>();
  /** ADR-342 Decision 15 — a level's total or group count cannot replace the raw row count. */
  private readonly overLocalCap = new Set<string>();
  /** ADR-342 §4.5 — the server's own clock the last first page carried (`serverTimePath`), by collection. */
  private readonly serverTimes = new Map<string, string>();
  /** ADR-343's period evaluation reads the server's clock of a collection's answer (§4.5). */
  serverTimeOf(collectionId: string): string | undefined {
    return this.serverTimes.get(collectionId);
  }
  /** ADR-342 §4.3 — the totals row the last first page carried (`totalsPath`), by collection. */
  private readonly pathTotals = new Map<
    string,
    Readonly<Record<string, unknown>>
  >();
  /** ADR-284 — a variable write that a text condition reads loads again after a pause. */
  private viewReloadTimer: ReturnType<typeof setTimeout> | undefined;
  /**
   * ADR-343 Decision 5 — the session's reference instant (ms) the date reads of its views take: set
   * at the entry, again at each re-read of the data (`loadRouted`) and when the local day turns
   * (`startDayClock`). It holds still in between, so a view's result is the same until one of those.
   */
  private clockNow = sessionNow();
  private dayClockTimer: ReturnType<typeof setTimeout> | undefined;
  /** Collections the session loads only for the view their request carries. */
  private readonly viewLoaded = new Set<string>();
  /** The resolved view the accepted API rows answer (never the next request's view). */
  private readonly loadedViewQueries = new Map<string, CatalogRowQuery>();
  /**
   * ADR-343 — the queries lists inside repeated rows were read with (`!row` resolved to the item's
   * value), by bound node: each is one view of its collection (`bindingViews`). Kept in the order
   * they were last read — the most recent as many as the node has records are the ones drawn.
   */
  private readonly rowQueries = new Map<string, Map<string, CatalogRowQuery>>();
  private readonly rowSyncQueued = new Set<string>();
  /**
   * ADR-342 Decision 8 — the hierarchy (parent field) the rows loaded for a collection are the top
   * level of: another hierarchy's rows are not the top of this one (`childrenOf`).
   */
  private readonly loadedTreeFields = new Map<string, string>();
  /** ADR-351 — whole-hierarchy loads that nothing proved to be every row. */
  private readonly unprovenTrees = new Set<string>();
  /** Tables the server sorts (their endpoint reads `sortDescriptor`) — no client sort on them. */
  private readonly serverSortedTables = new Set<string>();
  /** The session is telling its view a Table's sort (`echoTableSort`) — not a sort being set. */
  private echoing = false;
  /** Each collection's load (`useAsyncList.loadingState`) — what a bound Table · Skeleton shows. */
  private readonly loadingStates = new Map<string, CatalogLoadingState>();
  /**
   * ADR-352 Phase 7 — collections whose last answer was a failure: till another answer comes (not till another
   * request starts — an interval asks quietly, `idle`).
   */
  private readonly failedLoads = new Set<string>();
  /**
   * ADR-322 Phase 6 (사용자 결정 4) — a collection's levels asked by parent key, the keys a later
   * level brought that an earlier one had, and who reads them (`cascaderLevels`).
   */
  private readonly levelLoads = new Map<
    string,
    Map<string, CatalogCascaderLevelState>
  >();
  private readonly levelConflicts = new Map<string, Set<string>>();
  private readonly levelListeners = new Map<string, Set<() => void>>();
  private levelVersion = 0;
  private readonly levelWarned = new Set<string>();
  /** Endpoint submits in flight — a `reload` waits for them (`await fetch; list.reload()`). */
  private readonly pendingSubmits = new Set<Promise<unknown>>();
  /** Writes a record's runtime props (the view's rule runtime — `attachRuntimeProps`). */
  private runtimePropsWriter:
    | ((id: string, patch: Readonly<Record<string, unknown>>) => void)
    | undefined;
  /** ADR-318 Phase 5 — the 「Remember sizes」 Panels given their kept state (once a record). */
  private readonly restoredPanels = new Set<string>();
  /** The project variables (the document's — ADR-286). */
  private get variables(): readonly VariableDef[] {
    return this.data().variables;
  }
  /**
   * The project's API endpoints as the shared components read them (`CollectionDataContext`):
   * FileUpload resolves its endpoint id here, an API-bound collection runs its endpoint. A new
   * object when the endpoints change (`syncServices`).
   */
  private services: CollectionDataServices = catalogPreviewDataServices([]);
  private servicesOf: readonly ApiEndpointDefinition[] = [];
  private syncServices(): void {
    const endpoints = this.endpoints;
    if (endpoints === this.servicesOf) return;
    this.servicesOf = endpoints;
    this.services = catalogPreviewDataServices(
      endpoints as ApiEndpointDefinition[],
      // (ADR-313 — the intake reads the collections as they are at each run.)
      () => this.collections,
    );
  }
  private state: RuntimeStateHandle | undefined;
  private version = 0;
  private readonly listeners = new Set<() => void>();

  private tableController: CatalogTableController | undefined;
  /**
   * ADR-353 — the controller where this tab can make one: a Publish document without the data unit
   * has none (it holds no Table · no bound list), so what every document runs reads it through this.
   */
  private get tablesIfReady(): CatalogTableController | undefined {
    return (
      this.tableController ??
      (featureReady(createCatalogTableController) ? this.tables : undefined)
    );
  }
  /** ADR-315 — the Tables' state · writes · menus (`catalogTableController.ts`). */
  get tables(): CatalogTableController {
    if (!this.tableController) {
      // (not ready: the call itself reports the miss — the app installs the unit and draws again)
      const made = createCatalogTableController(this.tableHost());
      this.tableController = made;
      for (const listener of this.scopeListeners.keys())
        this.scopeListeners.set(listener, made.scopes.subscribe(listener));
    }
    return this.tableController;
  }
  /** A filter bar scope's listeners — a controller made later takes them. */
  private readonly scopeListeners = new Map<
    CatalogFilterScopeListener,
    (() => void) | undefined
  >();
  // (a component tells these for any selection · any search text, a Table's or not: a document
  //  without the data unit has no Table to tell — ADR-353)
  chooseTableColumns(menuId: string, keys: unknown): void {
    this.tablesIfReady?.chooseTableColumns(menuId, keys);
  }
  searchTable(tableId: string, text: unknown): void {
    this.tablesIfReady?.searchTable(tableId, text);
  }
  treeTable(tableId: string, by: unknown): void {
    this.tablesIfReady?.treeTable(tableId, by);
  }
  /** ADR-320 Phase 5 — told when a bar's scope changes (a document without bars: never). */
  subscribeFilterScopes(listener: CatalogFilterScopeListener): () => void {
    this.scopeListeners.set(
      listener,
      this.tableController?.scopes.subscribe(listener),
    );
    return () => {
      this.scopeListeners.get(listener)?.();
      this.scopeListeners.delete(listener);
    };
  }
  /** A root was built · a page filled: what the browser kept is taken at the next `changed()`. */
  private restoreDue = true;
  /** ADR-353 — the scope of the library this session opened with (none = the whole library). */
  private readonly libraryScope: ReturnType<typeof libraryScope>;
  constructor(
    library: CatalogLibrary,
    private readonly options: CatalogPreviewSessionOptions,
  ) {
    this.libraryScope = libraryScope(library);
    void this.tablesIfReady;
    this.startDayClock();
    this.receiver = new CatalogPreviewReceiver(
      library,
      options.requestSnapshot,
      (_graph, ops) => this.currentRoot!.sync(ops),
    );
    // (ADR-291 — computed cells read before the formula engine loaded were `null`: read again.)
    this.stopRuntimeSubscriptions.push(
      onFormulaEngineLoaded(() => {
        if (this.disposed) return;
        const errors = this.currentRoot?.refreshRows() ?? [];
        if (errors.length)
          console.error("[CatalogPreview] formula:", ...errors);
        this.changed();
      }),
    );
    // (ADR-302 — a non-default theme read before its ladder chunk loaded was the seed: apply it again.)
    const reapplyTheme = () => {
      if (this.disposed || !this.runtime || !this.applyTheme(false)) return;
      this.currentRoot = this.createRoot();
      this.changed();
    };
    // (Publish carries no full icon set: a glyph read before the set arrived kept its box without
    //  knowing whether the name exists. A name that turned out not to exist gives its box back —
    //  read again; names that do exist only fill their glyph (`Icon`), nothing is rebuilt. The
    //  Builder's Preview installs the full set before any session, so this never fires there.)
    this.stopRuntimeSubscriptions.push(
      onIconDataRefuted(() => {
        if (this.disposed || !this.runtime) return;
        this.currentRoot = this.createRoot();
        this.changed();
      }),
    );
    this.stopRuntimeSubscriptions.push(
      onThemeLaddersLoaded(reapplyTheme),
      // (ADR-345 2c — a set the theme names was prepared after the theme was read.)
      onDesignSystemPrepared(reapplyTheme),
      // (A `system` theme follows the OS switching appearance while the page is open.)
      onSystemColorSchemeChange(reapplyTheme),
    );
    this.receiver.subscribe((update) => {
      this.syncServices();
      if (update.invalidatedIds === "all") {
        this.runtime = new CatalogRuntime(update.graph);
        this.tablesIfReady?.restoredTables.clear();
        this.tablesIfReady?.searchedTables.clear();
        this.stagedRowWindows.clear();
        this.rowsSeen.clear();
        this.openState(update.graph.projectId);
        this.syncDefinitions();
        this.applyTheme(true);
        this.currentRoot = this.createRoot();
        this.reportState();
      } else {
        this.syncDefinitions();
        if (this.applyTheme(false)) this.currentRoot = this.createRoot();
        // (The shown page removed: the page shown now — the project's first — may be a shell.)
        else this.fillShown();
      }
      // (ADR-320 Decision 4 — how the rows are served may have changed: the held filter trees
      //  are judged again before the request is made.)
      if (this.currentRoot) this.tablesIfReady?.rejudgeFilters();
      // (ADR-284: a view bound · changed in the document is another request for its endpoint.)
      this.loadRouted();
      this.changed();
    });
  }
  /** The session's side of its Table controller (`CatalogTableHost` — what the Tables read and call). */
  private tableHost(): CatalogTableHost {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- the host's getters read the session
    const session = this;
    return {
      boundTableRecords: (...args) => session.boundTableRecords(...args),
      collectionItems: (...args) => session.collectionItems(...args),
      itemsByKeys: (...args) => session.itemsByKeys(...args),
      collectionRowService: (...args) => session.collectionRowService(...args),
      referenceCellKeys: (...args) => session.referenceCellKeys(...args),
      viewRequestLimits: (...args) => session.viewRequestLimits(...args),
      get collections() {
        return session.collections;
      },
      get currentRoot() {
        return session.currentRoot;
      },
      get echoing() {
        return session.echoing;
      },
      get filterAddress() {
        return session.filterAddress;
      },
      set echoing(value) {
        session.echoing = value;
      },
      get graph() {
        return session.graph;
      },
      itemSources: (...args) => session.itemSources(...args),
      get loadArguments() {
        return session.loadArguments;
      },
      loadRouted: (...args) => session.loadRouted(...args),
      get options() {
        return session.options;
      },
      pageUnit: (...args) => session.pageUnit(...args),
      recordRowSlices: (...args) => session.recordRowSlices(...args),
      remotePages: (...args) => session.remotePages(...args),
      get root() {
        return session.root;
      },
      get runtimePropsWriter() {
        return session.runtimePropsWriter;
      },
      serverSort: (...args) => session.serverSort(...args),
      get serverSortedTables() {
        return session.serverSortedTables;
      },
      serverView: (...args) => session.serverView(...args),
      serverFacet: (...args) => session.serverFacet(...args),
      showPage: (...args) => session.showPage(...args),
      sortCollection: (...args) => session.sortCollection(...args),
      stageRowWindows: (...args) => session.stageRowWindows(...args),
      stateSource: (...args) => session.stateSource(...args),
      update: (...args) => session.update(...args),
      updateMany: (...args) => session.updateMany(...args),
      get viewReloadTimer() {
        return session.viewReloadTimer;
      },
      set viewReloadTimer(value) {
        session.viewReloadTimer = value;
      },
    };
  }

  get root(): CatalogCompositionRoot | undefined {
    return this.currentRoot;
  }
  /** The site's language (`ProjectEntry.site.lang`; none set — the environment's). */
  private siteLanguage(): string {
    return this.graph ? catalogSiteLanguage(this.graph) : "en";
  }

  get graph(): CatalogGraph | undefined {
    return this.receiver.graph;
  }
  /** The data services the Preview's components read (a new object when the Builder sends data). */
  get dataServices(): CollectionDataServices {
    return this.services;
  }
  /** Changes whenever what the view shows may change (a `useSyncExternalStore` snapshot). */
  getVersion = (): number => this.version;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /**
   * One message from the Builder: a catalog payload or the editor's page. Returns the receipt of a
   * payload (`ignored` for anything else).
   */
  receive(value: unknown): CatalogPreviewReceipt {
    // ADR-345 2c — a set the Builder prepared: hydrate it, keep its bundle CSS, build its library
    //   (a theme naming it is drawn with the current set until then — `onDesignSystemPrepared`).
    //   The validator loads with the first set (`register.ts` — not in the first chunk).
    const designSystem = parseCatalogPreviewDesignSystem(value);
    if (designSystem) {
      void this.receiveDesignSystem(designSystem);
      return { kind: "ignored" };
    }
    const view = parseCatalogPreviewView(value);
    if (view) {
      const breakpoint = view.breakpoint ?? "desktop";
      if (breakpoint !== this.breakpoint) {
        this.breakpoint = breakpoint;
        if (this.runtime) {
          this.currentRoot = this.createRoot();
          this.changed();
        }
      }
      this.navigate(view.pageId);
      return { kind: "ignored" };
    }
    const data = parseCatalogPreviewData(value);
    if (data) {
      // ADR-286 R7: the message carries API rows only — the definitions are the document's.
      const rows = new Map<string, Record<string, unknown>[]>();
      this.builderWhole.clear();
      for (const item of data.collections) {
        const id = item.id;
        if (typeof id !== "string" || !Array.isArray(item.runtimeData))
          continue;
        rows.set(id, item.runtimeData as Record<string, unknown>[]);
        if (item.runtimeWhole === true) this.builderWhole.add(id);
      }
      this.runtimeRows = rows;
      // Items the Builder loaded again replace a `reload`'s (the newer load wins).
      const loadedAgain: string[] = [];
      for (const collection of this.collections) {
        if (!collection.id) continue;
        const received = JSON.stringify(collection.runtimeData ?? null);
        if (
          this.receivedItems.has(collection.id) &&
          this.receivedItems.get(collection.id) !== received
        ) {
          this.dropMainList(collection.id);
          this.loadedViewQueries.delete(collection.id);
          this.loadedTreeFields.delete(collection.id);
          loadedAgain.push(collection.id);
        }
        this.receivedItems.set(collection.id, received);
      }
      this.syncServices();
      this.syncDefinitions();
      if (this.currentRoot) {
        const errors = [
          ...this.currentRoot.refreshRows(),
          // A project variable added or renamed: every template reads by name.
          ...this.currentRoot.refreshState(),
        ];
        if (errors.length) console.error("[CatalogPreview] data:", ...errors);
        // (ADR-320 Decision 4 — the data definitions changed: the held filter trees again.)
        this.tablesIfReady?.rejudgeFilters();
      }
      // (ADR-338 — the rows its references read are asked for again too: a row may be new there.)
      for (const id of loadedAgain) this.syncReferenceList(id, true);
      this.loadRouted();
      this.changed();
      return { kind: "ignored" };
    }
    // (ADR-307 후속: the first root is built at the editor's page and breakpoint.)
    const opening = catalogPreviewSnapshotView(value);
    if (opening) {
      this.snapshotPage = opening.pageId;
      this.breakpoint = opening.breakpoint ?? "desktop";
    }
    return this.receiver.receive(value);
  }
  /**
   * ADR-345 2c — hydrate a set the Builder sent, keep its bundle, build its library (resolves when
   * it is prepared; a refused stored form is logged and nothing is registered).
   */
  async receiveDesignSystem(
    message: CatalogPreviewDesignSystemMessage,
  ): Promise<void> {
    try {
      const { registerDesignSystem } = await import("../designSystem/register");
      const registered = registerDesignSystem(message.definition, {
        revision: message.revision,
      });
      if (!registered.ok) {
        console.error(
          "[CatalogPreview] design system refused:",
          registered.rejections,
        );
        return;
      }
      setDesignSystemBundleCss(registered.set, message.css);
      // (ADR-353 — the set's library of this session's scope: the same definitions, its values)
      await prepareDesignSystemLibrary(registered.set, this.libraryScope);
      // (a set prepared before — an older content that came back — fires no prepare event)
      notifyDesignSystemCurrent(registered.set);
    } catch (error) {
      console.error("[CatalogPreview] design system:", error);
    }
  }
  /** Ask for a snapshot (the Preview document just loaded). */
  request(): void {
    this.receiver.request();
  }

  /** The page shown: the one navigated to, else the project's first page. */
  /** ADR-339 — the shown detail page's item title (the document head's). */
  pageItemTitle(): string | undefined {
    const pageId = this.pageId;
    return pageId ? this.currentRoot?.pageItemTitle(pageId) : undefined;
  }

  get pageId(): EntryId<"page"> | undefined {
    const graph = this.graph;
    if (!graph) return undefined;
    if (this.shownPage && graph.getEntry(this.shownPage)?.kind === "page")
      return this.shownPage;
    const project = graph.getEntry(graph.projectId);
    return project?.kind === "project" ? project.pageIds[0] : undefined;
  }
  private currentPath: string | undefined;
  private address: CatalogFilterAddress | undefined;
  private addressNotice = false;
  /**
   * ADR-320 Phase 5 (사용자 결정 5) — the published app's address as the filter scopes read and write
   * it: the query of the shown path (`#/orders?f.<bar>=<tree>`). A write changes the path only — the
   * app (Publish `App.tsx`) replaces its address entry when the path before the query is the same.
   * Absent in the Builder's Preview (no address).
   */
  get filterAddress(): CatalogFilterAddress | undefined {
    if (!this.options.addressFilters) return undefined;
    return (this.address ??= {
      read: (key) => {
        const path = this.path;
        return path ? catalogPathQuery(path, key) : undefined;
      },
      write: (key, value, notify) => {
        const path = this.path;
        if (!path) return;
        const next = catalogPathWithQuery(path, key, value);
        if (next === path) return;
        this.currentPath = next;
        if (notify) this.changed();
        // (A tree restored while the rows are read — no notice now: the app's address follows
        //  once that read is over.)
        else if (!this.addressNotice) {
          this.addressNotice = true;
          queueMicrotask(() => {
            this.addressNotice = false;
            this.changed();
          });
        }
      },
    });
  }
  get path(): string | undefined {
    const page = this.pageId && this.graph?.getEntry(this.pageId);
    return (
      this.currentPath ??
      (page && page.kind === "page" ? page.route : undefined)
    );
  }
  navigate(pageId: EntryId<"page">, path?: string): void {
    const page = this.graph?.getEntry(pageId);
    if (page?.kind !== "page") return;
    const samePage = pageId === this.shownPage;
    const nextPath = path ?? (samePage ? this.currentPath : page.route);
    if (samePage && !this.notFoundPath && nextPath === this.currentPath) return;
    this.shownPage = pageId;
    this.currentPath = nextPath;
    this.notFoundPath = undefined;
    if (!samePage) this.state?.enterPage(pageId);
    this.fillShown();
    // (ADR-320 Phase 5 — a link · the browser's back names other filter trees.)
    this.tablesIfReady?.scopes.followAddress(this.pageId);
    // Another path (`/detail/u1` → `/detail/u2`, or into the page): the `{{ params.… }}` readers
    // resolve again.
    if (this.currentRoot) {
      const errors = this.currentRoot.refreshState(
        new Set([CATALOG_PARAMS_ROOT]),
      );
      if (errors.length) console.error("[CatalogPreview] params:", ...errors);
    }
    this.loadRouted();
    this.changed();
  }
  /**
   * The page a new root builds in full: the one shown, else the editor's page the snapshot carried
   * (the `CATALOG_VIEW` that moves the Preview there comes after it), else the project's first.
   */
  private openingPage(): string | undefined {
    const graph = this.graph;
    const valid = (pageId: EntryId<"page"> | undefined) =>
      pageId && graph?.getEntry(pageId)?.kind === "page" ? pageId : undefined;
    return valid(this.shownPage) ?? valid(this.snapshotPage) ?? this.pageId;
  }
  /**
   * ADR-307 후속 (F10): the shown page's roots in full — a page built as a shell (not the page
   * shown when the root was built) fills when it is shown, and stays filled. A fill that fails is
   * tried again each time (the page shows its shell meanwhile).
   */
  private fillShown(): void {
    this.restoreDue = true;
    const root = this.currentRoot;
    const pageId = this.pageId;
    if (!root || !pageId || !root.hasPendingFill) return;
    for (const rootId of root.pendingFillRoots({ failed: true })) {
      if (root.pageOfRoot(rootId) !== pageId) continue;
      const report = root.fill(rootId, { retryFailed: true });
      if (report.errors.length)
        console.error("[CatalogPreview] page fill:", ...report.errors);
    }
  }
  /**
   * ADR-353 결정 8 (나) — fill the shown page's roots whose fill failed, once more: a Publish tab
   * calls it after it installed the code a fill stopped at (`apps/publish/src/App.tsx`).
   */
  retryFailedFills(): void {
    const root = this.currentRoot;
    const pageId = this.pageId;
    if (!root || !pageId) return;
    // (not `fillShown`: it returns first when `hasPendingFill` is false, and that does not count
    //  the roots whose fill failed)
    const failed = root
      .pendingFillRoots({ failed: true })
      .filter((rootId) => root.pageOfRoot(rootId) === pageId);
    if (!failed.length) return;
    this.restoreDue = true;
    for (const rootId of failed) {
      const report = root.fill(rootId, { retryFailed: true });
      if (report.errors.length)
        console.error("[CatalogPreview] page fill:", ...report.errors);
    }
    this.changed();
  }
  /** The shown path's route params (`:id` segments of the page's route — `{{ params.id }}`). */
  get params(): Readonly<Record<string, string>> {
    const graph = this.graph;
    const path = this.path;
    return (graph && path && resolveCatalogRoute(graph, path)?.params) || {};
  }
  /** The path an internal link or a navigate action asked for and no page answers to. */
  private notFoundPath: string | undefined;
  get notFound(): string | undefined {
    return this.notFoundPath;
  }
  /**
   * Go to a path (an internal link, a `navigate` action — the old router): the page whose route
   * is the path or fits it with `:param` segments; none = the project's `/404` page, else the
   * built-in not-found view (`notFound`). Returns whether a page answered.
   */
  navigateTo(path: string): boolean {
    const graph = this.graph;
    if (!graph) return false;
    const match = resolveCatalogRoute(graph, path);
    if (match) {
      this.navigate(match.pageId, path);
      return true;
    }
    const fallback = catalogNotFoundPage(graph);
    if (fallback) {
      this.navigate(fallback, path);
      return false;
    }
    if (this.notFoundPath !== path) {
      this.notFoundPath = path;
      this.currentPath = path;
      this.changed();
    }
    return false;
  }

  /** A variable's runtime value (`undefined` before a snapshot). */
  readState(variableId: string, scope: RuntimeScope): unknown {
    return this.state?.read(variableId, scope);
  }
  /**
   * A `setState` rule's write. An element variable's value lives under the record that draws its
   * owner in the trigger's render context (`instanceKeyFor`), else the owner's first record.
   */
  writeState: NonNullable<DispatchDeps["writeState"]> = ({
    variableId,
    op,
    value,
    instanceKeyFor,
  }) => {
    const scope = this.variableScope(variableId, instanceKeyFor);
    if ("reason" in scope) return { ok: false, reason: scope.reason };
    const result = this.state!.write({
      variableId,
      op,
      value,
      scope: scope.scope,
    });
    return result.ok
      ? { ok: true }
      : { ok: false, reason: result.reason ?? "setState 실패" };
  };
  /** A variable's current value as a rule reads it (`!var.<id>` — the scope `writeState` writes). */
  readVariable: NonNullable<DispatchDeps["readState"]> = ({
    variableId,
    instanceKeyFor,
  }) => {
    const scope = this.variableScope(variableId, instanceKeyFor);
    return "reason" in scope
      ? undefined
      : { value: this.state!.read(variableId, scope.scope) };
  };
  /**
   * The scope a variable's value lives in. An element variable's value lives under the record that
   * draws its owner in the trigger's render context (`instanceKeyFor`), else the owner's first record.
   */
  private variableScope(
    variableId: string,
    instanceKeyFor: ((ownerElementId: string) => string) | undefined,
  ): { scope: RuntimeScope } | { reason: string } {
    const definition = this.state?.getDefinition(variableId);
    if (!this.state || !definition)
      return { reason: `변수 없음: ${variableId}` };
    const owner = definition.owner;
    if (owner.kind === "element") {
      const key = instanceKeyFor?.(owner.elementId);
      const instanceKey =
        key && this.currentRoot?.domInputs.has(key)
          ? key
          : this.currentRoot?.recordsOfSource(owner.elementId)[0];
      if (!instanceKey)
        return { reason: `변수 소유 요소 없음: ${owner.elementId}` };
      return { scope: { kind: "element", instanceKey } };
    }
    return {
      scope:
        owner.kind === "page"
          ? { kind: "page", pageId: owner.pageId }
          : { kind: "project" },
    };
  }
  /**
   * ADR-257 Phase 4 — a Table's Preview sort (RAC `onSortChange`; undefined = the document's
   * order). A bound Table's rows are sorted by the resolver before its height takes them, so the
   * bound roots resolve again.
   */
  /**
   * ADR-281 Decision 6 — show the theme in a color mode a rule set (a page root's `colorScheme`):
   * the same `applyTheme` with the mode replaced, so the CSS variable sets stay the theme's.
   */
  setColorScheme(mode: "light" | "dark"): void {
    const graph = this.runtime?.graph;
    const state = graph ? this.options.theme?.(graph) : undefined;
    if (!state || this.colorMode === mode) return;
    this.colorMode = mode;
    this.options.applyTheme?.({ ...state, colorMode: mode });
  }

  /** ADR-325 — a collection's store (made at its first read). */
  private storeOf(collectionId: string): CollectionStore {
    let store = this.stores.get(collectionId);
    if (!store)
      this.stores.set(collectionId, (store = createCollectionStore()));
    return store;
  }
  /**
   * ADR-325 Decision 7 — a row's own key: the collection's key field, else `id` · `key` · `value`
   * (the binding's value field is a component's item key, never the store's).
   */
  /** The key of a collection's key field (the field its rows are told apart by). */
  private keyFieldKeyOf(collectionId: string): string | undefined {
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    return collection?.keyField
      ? collection.schema?.find((field) => field.id === collection.keyField)
          ?.key
      : undefined;
  }
  private dataKeyOf(
    collectionId: string,
  ): (row: Readonly<Record<string, unknown>>) => string | number | undefined {
    return collectionRowKeyOf(
      this.collections.find((item) => item.id === collectionId),
    );
  }
  /** How a collection's rows nest (a Tree's children · parent field) for the overlay. */
  private shapeOf(
    collectionId: string,
  ): OverlayShape & { readonly id: string } {
    const childrenKey = this.childrenKeyOf(collectionId);
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    return {
      ...(childrenKey ? { childrenKey } : {}),
      dataKey: this.dataKeyOf(collectionId),
      id: `${childrenKey ?? ""}\u0000${collection?.keyField ?? ""}`,
    };
  }
  /** A request starts: its sequence (a later request's answer wins over an earlier one's). */
  private startRequest(): number {
    const at = (this.requestSeq += 1);
    this.inFlight.add(at);
    return at;
  }
  /** A request ended (answered, failed or dropped): a remove's trace older than every one left goes. */
  private endRequest(at: number): void {
    this.inFlight.delete(at);
    const earliest = this.inFlight.size
      ? Math.min(...this.inFlight)
      : this.requestSeq + 1;
    for (const store of this.stores.values()) store.sweepTraces(earliest - 1);
  }
  /**
   * The list a collection shows without a load of its own: the Builder's API rows (an answer — a
   * row without a key is of it) or the author's rows (a row without a key is its place).
   */
  private sourceList(
    collectionId: string,
    api: boolean,
    rows: readonly unknown[],
  ): ListKey {
    const store = this.storeOf(collectionId);
    const requestKey: RequestKey = api ? "builder" : "authored";
    const held = `${collectionId}\u0000${requestKey}`;
    // (The Builder sending the same rows again is not a newer answer — a save's values stay.)
    const signature = api ? this.receivedItems.get(collectionId) : undefined;
    if (
      this.sourceRows.get(held) !== rows &&
      store.lists.has(requestKey) &&
      signature !== undefined &&
      this.sourceSignatures.get(held) === signature
    )
      this.sourceRows.set(held, rows);
    if (this.sourceRows.get(held) !== rows) {
      this.sourceSignatures.set(held, signature);
      const dataKey = this.dataKeyOf(collectionId);
      store.accept(requestKey, rows, {
        at: (this.requestSeq += 1),
        keyOf: (row) => {
          const key = dataKey(row);
          return key === undefined ? undefined : String(key);
        },
        keyless: api ? "answer" : "authored",
      });
      store.startList(requestKey, requestKey);
      this.sourceRows.set(held, rows);
    }
    return requestKey;
  }
  /**
   * The store holds the rows a collection shows without a load of its own (the Builder's · the
   * author's) — before an edit keys them (`itemSources` reads them as they are until a change).
   */
  private takeSource(collectionId: string): void {
    if (this.mainLists.has(collectionId)) return;
    const source = this.collections.find((item) => item.id === collectionId);
    if (!source) return;
    const api = !source.useMockData && !!source.runtimeData;
    this.sourceList(
      collectionId,
      api,
      (api ? source.runtimeData : source.mockData) ?? [],
    );
  }
  /** The rows a list shows: its rows with the collection's changes over them (remembered by revision). */
  private shownRows(
    collectionId: string,
    listKey: ListKey,
    /** A list the server answered for a view (사용자 결정 3 — `overlayRows`' `served`). */
    served?: CatalogServedList,
  ): readonly Record<string, unknown>[] {
    const store = this.storeOf(collectionId);
    const shape = this.shapeOf(collectionId);
    const cacheKey = `${collectionId}\u0000${listKey}\u0000${served?.key ?? ""}`;
    const revision = store.listRevision(listKey);
    const held = this.shownCache.get(cacheKey);
    if (held && held.revision === revision && held.shape === shape.id)
      return held.rows;
    const rows = overlayRows(
      store,
      store.listRows(listKey),
      shape,
      served,
    ) as readonly Record<string, unknown>[];
    this.shownCache.set(cacheKey, { revision, shape: shape.id, rows });
    return rows;
  }
  /** The collections as the bound components read them, for a form that names their rows. */
  shownSources(): readonly CollectionDataSource[] {
    return this.itemSources();
  }
  /**
   * ADR-325 Decision 4 — the collections as the bound components read them: each one's rows (its
   * own load's, else the Builder's API rows, else the author's) with its changes laid over them.
   */
  private itemSources(
    /** ADR-310 Phase 7 — a page list's own list (its query unit), in place of the collection's. */
    loaded?: ReadonlyMap<string, ListKey>,
    /** ADR-325 — the collection whose list the server answered for a view (inserts judged by it). */
    served?: { readonly collectionId: string } & CatalogServedList,
  ): readonly CollectionDataSource[] {
    if (
      !this.mainLists.size &&
      !this.referenceLists.size &&
      !loaded?.size &&
      !this.collections.some(
        (item) =>
          this.awaitingFirstAnswer(item) ||
          (!!item.id &&
            !item.useMockData &&
            !this.hierarchyRowsWhole(item as typeof item & { id: string })),
      ) &&
      ![...this.stores.values()].some(
        (store) =>
          store.changes.size ||
          store.order.length ||
          store.nested.size ||
          store.diverged,
      )
    )
      return this.collections;
    return this.collections.map((given) => {
      if (!given.id) return given;
      const source = this.withReferenceRows(
        given as typeof given & { id: string },
      );
      const list = loaded?.get(source.id);
      const own = list ?? this.mainLists.get(source.id);
      // (The items the snapshot shows — `resolveCollectionSnapshot`: mock when `useMockData`, else
      // the API's items, else mock.)
      const api = !source.useMockData && (!!own || !!source.runtimeData);
      const base = (api ? source.runtimeData : source.mockData) ?? [];
      const listKey = own ?? this.sourceList(source.id, api, base);
      const rows = this.shownRows(
        source.id,
        listKey,
        served?.collectionId === source.id ? served : undefined,
      );
      if (!own && rows === base) return source;
      // (A view's · a page's list in place of rows known to be every one: a child rollup reads the
      //  whole still, never the part this list holds.)
      const whole =
        list &&
        api &&
        !source.referenceRows &&
        this.hierarchiesOf(source.id).length
          ? {
              referenceRows: {
                rows: this.shownRows(
                  source.id,
                  this.mainLists.get(source.id) ??
                    this.sourceList(source.id, api, base),
                ),
              },
            }
          : {};
      return api
        ? {
            ...source,
            ...whole,
            runtimeData: rows as Record<string, unknown>[],
          }
        : { ...source, mockData: rows as Record<string, unknown>[] };
    });
  }
  /** A collection with the rows its references read apart from its own (`syncReferenceList`). */
  private withReferenceRows<T extends CollectionDataSource & { id: string }>(
    source: T,
  ): T {
    const held = this.referenceLists.get(source.id);
    if (source.useMockData) return source;
    // (ADR-351 Decision 7 — a hierarchy's rows that are not proven every row: a child rollup stays
    //  empty and a parent not among them does not read as gone.)
    if (!held && !this.hierarchyRowsWhole(source)) {
      const own = this.mainLists.get(source.id);
      return {
        ...source,
        referenceRows: {
          rows: own
            ? this.shownRows(source.id, own)
            : (source.runtimeData ?? []),
          partial: true,
        },
      };
    }
    // (ADR-343 Decision 8 — an API collection whose first answer has not come is not an empty table:
    //  a limit step · a rollup · a reference cell read through it wait, as for a list read apart.)
    if (!held)
      return this.awaitingFirstAnswer(source)
        ? { ...source, referenceRows: {} }
        : source;
    return {
      ...source,
      referenceRows: {
        ...(held.listed
          ? { rows: this.shownRows(source.id, REFERENCE_LIST) }
          : {}),
        ...(held.partial ? { partial: true } : {}),
      },
    };
  }
  /**
   * ADR-351 Decision 7 — whether the rows here are every row of an API collection with a hierarchy:
   * a level by level walk that matched its count, else a load with no next page whose total (or
   * declared pages' end) says so — a plain request to a server that answers by parent proves
   * nothing, its `total` being one level's. A collection with no hierarchy, or no endpoint, is as before.
   */
  private hierarchyRowsWhole(
    source: CollectionDataSource & { id: string },
  ): boolean {
    const id = source.id;
    if (!collectionHierarchies(source.schema).length) return true;
    const endpoint = this.endpointFilling(source);
    if (!endpoint) return true;
    if (this.unprovenTrees.has(id)) return false;
    const loaded = this.loadedTreeFields.get(id);
    if (loaded !== undefined) return loaded === TREE_WHOLE_ROWS;
    const own = this.mainLists.get(id);
    if (!own) return this.builderWhole.has(id);
    if (this.loadArguments.get(id)?.cursor !== undefined) return false;
    // (A view's answer: its total counts the rows the view keeps.)
    if (this.narrowedLoads.has(id)) return false;
    // (The rows the server gave — an unsaved insert · delete proves nothing of its total.)
    const count = this.storeOf(id).answeredLength(own);
    // (A server that answers by parent counts one level in its `total`: it proves nothing here.)
    return (
      !endpointAnswersByParent(endpoint) &&
      endpointAnswerComplete(
        endpoint,
        undefined,
        this.loadTotals.get(id),
        count,
      )
    );
  }
  /**
   * An API collection an endpoint fills whose rows have not come yet — no answer in its store (any
   * list: its own · a view's · a page's · a level's), none the Builder sent (`runtimeData`), not
   * failed, and not left to a rule (`manual`).
   */
  private awaitingFirstAnswer(collection: CollectionDataSource): boolean {
    return (
      !!collection.id &&
      !collection.useMockData &&
      !collection.runtimeData &&
      !this.mainLists.has(collection.id) &&
      // (The rows the Builder sent · the author wrote sit in the store as results too: not an answer.)
      !this.stores
        .get(collection.id)
        ?.answeredBesides(["builder", "authored"]) &&
      collection.status !== "error" &&
      this.loadingStates.get(collection.id) !== "error" &&
      !!this.endpointFilling(collection) &&
      executionModeOf(this.executionPolicyOf(collection.id)) !== "manual"
    );
  }
  /** A collection's items as the Preview shows them (the rules' edits included). */
  collectionItems(collectionId: string): readonly unknown[] {
    const collection = this.itemSources().find(
      (item) => item.id === collectionId,
    );
    if (!collection) return [];
    return !collection.useMockData && collection.runtimeData
      ? collection.runtimeData
      : (collection.mockData ?? []);
  }
  /**
   * `useListData.getItem(key)` for each key (in key order; `"all"` = every item shown): the items as
   * the Preview shows them, keyed as the bound components key them (`getItemKey` with the binding's
   * value field) — a tree's children included.
   */
  itemsByKeys(
    collectionId: string,
    keys: readonly string[] | "all",
  ): readonly unknown[] {
    if (keys === "all") return this.collectionItems(collectionId);
    const index = this.shownIndex(collectionId);
    return keys.flatMap((key) => {
      const shown = index.get(key);
      return shown ? [shown.row] : [];
    });
  }
  /**
   * ADR-338 Decision 5 — a collection's reference fields as a rule's item path reads past them: the
   * target rows as the Preview shows them, found by the one rule (`viewTargetMatch`). The items
   * themselves (`itemsByKeys`) stay the stored rows — they go out in a request whole.
   */
  itemReferences(collectionId: string): RuleItemReferences | undefined {
    const schema = this.collections.find(
      (item) => item.id === collectionId,
    )?.schema;
    if (!schema?.some(fieldReferenceOf)) return undefined;
    const targets = viewRunReferences(this.itemSources());
    const childrenKey = this.childrenKeyOf(collectionId);
    return {
      targetOf: (key) => {
        const field = resolveField(schema, key);
        const reference = fieldReferenceOf(field);
        if (!field || !reference) return undefined;
        const target = targets(reference.collectionId);
        const matchOf = target && viewTargetMatch(target, reference.keyField);
        return {
          over: isPageField(field),
          matchOf: (value) => matchOf?.(value) ?? { kind: "missing" },
        };
      },
      ...(childrenKey ? { childrenKey } : {}),
    };
  }
  /**
   * ADR-325 — a collection's shown items by the key a component gives them (`getItemKey` with the
   * Tree's value field, else the collection's key field — every level of a tree), each with its
   * store key. R2: a list keyed by another value field (a binding's `fieldMap.value`) finds its
   * items by that field too.
   */
  private shownIndex(
    collectionId: string,
    storeKeys = false,
  ): Map<string, CatalogShownItem> {
    this.takeSource(collectionId);
    const items = this.collectionItems(collectionId) as CatalogItems;
    const keyField = this.treeFieldKeyOf(collectionId, "value");
    const childrenKey = this.childrenKeyOf(collectionId);
    const shape = this.shapeOf(collectionId);
    const index = new Map<string, CatalogShownItem>();
    const all: CatalogShownItem[] = [];
    const visit = (level: CatalogItems, parent: RowKey | null) =>
      level.forEach((row, at) => {
        const key = levelKey(row, at, parent, shape);
        const shown = { key, row, parent };
        all.push(shown);
        const own = storeKeys ? key : itemKey(row, at, keyField);
        if (!index.has(own)) index.set(own, shown);
        const children = childItemsOf(row, childrenKey);
        if (children) visit(children, key);
      });
    visit(items, null);
    if (storeKeys) return index;
    for (const field of this.listValueFields(collectionId)) {
      if (field === keyField) continue;
      for (const shown of all) {
        const value = shown.row[field];
        const text =
          typeof value === "string" && value
            ? value
            : typeof value === "number"
              ? String(value)
              : undefined;
        if (text !== undefined && !index.has(text)) index.set(text, shown);
      }
    }
    return index;
  }
  /** 편집을 시작한 행의 최신 값. 다른 행의 표시 key와 겹쳐도 원본으로 찾는다. */
  itemByStoreKey(collectionId: string, key: string) {
    this.takeSource(collectionId);
    return (
      this.stores.get(collectionId)?.knownRow(key) ??
      this.shownIndex(collectionId, true).get(key)?.row
    );
  }
  /** The value fields (`fieldMap.value`) the lists bound to a collection key their items by. */
  private listValueFields(collectionId: string): string[] {
    const graph = this.graph;
    if (!graph) return [];
    const schema =
      this.collections.find((item) => item.id === collectionId)?.schema ?? [];
    const fields = new Set<string>();
    for (const id of graph.bindingsOf(`data:collection:${collectionId}`)) {
      const entry = graph.getEntry(id as never);
      const field =
        entry?.kind === "node" ? entry.binding?.fieldMap.value : undefined;
      if (!field) continue;
      const fieldId = field.replace(/^data:field:/, "");
      fields.add(schema.find((item) => item.id === fieldId)?.key ?? fieldId);
    }
    return [...fields];
  }
  /**
   * The schema's fields of a new item's value (`append` · `insert`), in the collection's stored
   * values (ADR-313 Decision 4 — a Form's values are texts: the text rule reads them by the field's
   * type and notation; values that already have a type are kept). A collection without a schema
   * takes every field.
   */
  private itemValues(
    collection: CollectionDataSource,
    value: Readonly<Record<string, unknown>>,
  ): Record<string, unknown> {
    const schema = collection.schema ?? [];
    const keys = new Set(schema.map((field) => field.key));
    const next: Record<string, unknown> = {};
    for (const [key, field] of Object.entries(value))
      if (!schema.length || keys.has(key)) next[key] = field;
    if (!schema.length) return next;
    return normalizeRows([next], schema, "text", {
      readDateText: coerceDateText,
    }).rows[0] as Record<string, unknown>;
  }
  /**
   * The fields an item's write changes (`update` · `updateMany`), in the collection's stored values
   * (as `itemValues`).
   *
   * ADR-317 사용자 결정 8 — one judgment for every write to an item: a field whose
   * value its type cannot read (`normalizeRows`' `unread` · `precision` — the text would become
   * `null` — and `typeMismatch` — a value of another type) is not written, the item keeps its value;
   * a computed field (`formula` — its cells are computed when the rows are read) is not written
   * either. They come back in `refused`, by field key. An empty text is not refused (the field's
   * empty value).
   */
  private itemFields(
    collection: CollectionDataSource,
    value: Readonly<Record<string, unknown>>,
  ): {
    patch: Record<string, unknown>;
    refused: Record<string, CatalogFieldRefusal>;
  } {
    const schema = collection.schema ?? [];
    const byKey = new Map(schema.map((field) => [field.key, field]));
    const pages = !!collection.id && this.isPagesCollection(collection.id);
    const next: Record<string, unknown> = {};
    const refused: Record<string, CatalogFieldRefusal> = {};
    for (const [key, field] of Object.entries(value)) {
      const declared = byKey.get(key);
      if (schema.length && !declared) refused[key] = "unknown";
      else if (isDerivedField(declared)) refused[key] = "computed";
      // ADR-337 rule 3 — a Pages row's own columns are the page's: no edit here changes them.
      else if (pages && declared && pagesSystemFieldOf(declared))
        refused[key] = "system";
      else next[key] = field;
    }
    if (!schema.length) return { patch: next, refused };
    const { rows, report } = normalizeRows([next], schema, "text", {
      readDateText: coerceDateText,
    });
    const patch = { ...(rows[0] as Record<string, unknown>) };
    for (const counts of [report.unread, report.precision, report.typeMismatch])
      for (const key of Object.keys(counts ?? {})) {
        delete patch[key];
        refused[key] = "unread";
      }
    return { patch, refused };
  }
  private edit(
    collectionId: string,
    plan: (
      collection: CollectionDataSource,
      items: readonly unknown[],
    ) => CatalogItemEdit | { reason: string },
    returnKey = false,
  ): { ok: boolean; reason?: string; seq?: number; key?: string } {
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    if (!collection)
      return { ok: false, reason: `collection 없음: ${collectionId}` };
    const edit = plan(collection, this.collectionItems(collectionId));
    // ADR-337 rule 1 — the Pages collection's rows are the pages: an edit adds · removes · moves none
    // (its cells: `itemFields`).
    if (
      this.isPagesCollection(collectionId) &&
      !("reason" in edit) &&
      edit.kind !== "update" &&
      edit.kind !== "updateMany"
    )
      return { ok: false, reason: PAGES_ROWS_REFUSED };
    if ("reason" in edit) return { ok: false, reason: edit.reason };
    const seq = (this.editCount += 1);
    const key = this.writeChange(collectionId, edit, seq);
    // (The lists reading this collection — its bindings and the collections referring to it — as a
    //  save · discard · reload reads them, keeping the records of the rows whose data is the same
    //  (`values`). 2026-12-03: every bound list of the page was resolved again, every row of its
    //  window — a Gantt drop beside a 950-row Table, 400 ms at 4x CPU in the production build.)
    const errors = [
      ...(this.currentRoot?.refreshRows(
        new Set([`data:collection:${collectionId}`]),
        "values",
      ) ?? []),
      // (ADR-324 — the save bar's count reads the changes.)
      ...this.refreshChangesReaders(collectionId),
    ];
    if (errors.length)
      console.error(`[CatalogPreview] ${edit.kind}:`, ...errors);
    this.changed();
    return returnKey && key !== undefined
      ? { ok: true, seq, key }
      : { ok: true, seq };
  }
  /**
   * ADR-325 Decision 3 — an edit into the collection's changes, by store key (the keys an edit names
   * are the components' — `shownIndex` finds their rows). An inserted row's store key is its own key
   * value, else the edit's (`insert · <seq>`).
   */
  private writeChange(
    collectionId: string,
    edit: CatalogItemEdit,
    seq: number,
  ): string | undefined {
    const store = this.storeOf(collectionId);
    const index = this.shownIndex(
      collectionId,
      "storeKeys" in edit && edit.storeKeys,
    );
    // (A row another list shows — a page list's, a pinned row — by its own key.)
    const find = (key: string): CatalogShownItem | undefined => {
      const shown = index.get(key);
      if (shown) return shown;
      const row = store.knownRow(key);
      return row ? { key, row, parent: null } : undefined;
    };
    const parentOf = (key: string | null | undefined) =>
      key == null ? key : (find(key)?.key ?? key);
    const place = (at: CatalogListPosition): StorePosition =>
      at === "start" || "index" in at
        ? at
        : "before" in at
          ? { before: find(at.before)?.key ?? at.before }
          : { after: find(at.after)?.key ?? at.after };
    const dataKey = this.dataKeyOf(collectionId);
    const newKey = (item: Readonly<Record<string, unknown>>) => {
      const own = dataKey(item);
      return own === undefined ? `insert\u0005${seq}` : String(own);
    };
    switch (edit.kind) {
      case "append": {
        const key = newKey(edit.item);
        const parent = parentOf(edit.parent);
        store.insert(
          key,
          edit.item,
          seq,
          {
            kind: "append",
            key,
            ...(parent != null ? { parent } : {}),
          },
          edit.insertParent,
        );
        return key;
      }
      case "insert": {
        const key = newKey(edit.item);
        const parent = parentOf(edit.parent);
        store.insert(key, edit.item, seq, {
          kind: "insert",
          key,
          at: place(edit.at),
          ...(parent != null ? { parent } : {}),
        });
        return;
      }
      case "update": {
        const shown = find(edit.key);
        if (shown) store.update(shown.key, edit.patch, seq, shown.row);
        return;
      }
      case "updateMany":
        for (const { key, patch } of edit.patches) {
          const shown = find(key);
          if (shown) store.update(shown.key, patch, seq, shown.row);
        }
        return;
      case "remove": {
        // (`"all"` — every row shown now, its subtree with it.)
        const rows =
          edit.keys === "all"
            ? [...index.values()].filter((shown) => shown.parent === null)
            : edit.keys.flatMap((key) => {
                const shown = find(key);
                return shown ? [shown] : [];
              });
        for (const shown of new Set(rows))
          store.remove(shown.key, seq, shown.row);
        return;
      }
      case "move": {
        for (const { key, patch } of edit.values ?? []) {
          const shown = find(key);
          if (shown) store.update(shown.key, patch, seq, shown.row);
        }
        const toParent = parentOf(edit.toParent);
        store.move({
          kind: "move",
          keys: edit.keys.map((key) => find(key)?.key ?? key),
          to: place(edit.to) as Exclude<StorePosition, "start">,
          ...(toParent !== undefined ? { toParent } : {}),
        });
      }
    }
  }
  /** ADR-317 Phase 4 — the last edit's number (a rule's edits are the ones after the number before it). */
  editSeq(): number {
    return this.editCount;
  }
  /**
   * ADR-325 Decision 3 (ADR-317 사용자 결정 6) — a save is sent: the changes the given edits wrote,
   * as they are now, wait for its answer (`beginSend`). The function returned takes the answer — the
   * request went through (every row confirmed: its sent values become the server's, only cells
   * written after the send stay unsaved) or not (every row rejected — its changes stay).
   * Undefined = the edits changed nothing that waits.
   */
  beginSave(seqs: readonly number[]): ((ok: boolean) => void) | undefined {
    const wanted = new Set(seqs);
    const tickets: { collectionId: string; ticket: string }[] = [];
    for (const [collectionId, store] of this.stores) {
      const ticket = store.beginSend(wanted);
      if (ticket) tickets.push({ collectionId, ticket });
    }
    if (!tickets.length) return undefined;
    return (ok) => {
      const at = (this.requestSeq += 1);
      const touched = new Set<string>();
      for (const { collectionId, ticket } of tickets) {
        const store = this.storeOf(collectionId);
        const entries = store.sends.get(ticket)?.entries ?? [];
        store.settle(
          ticket,
          entries.map((entry) => ({
            key: entry.key,
            result: ok ? ("confirmed" as const) : ("rejected" as const),
          })),
          at,
        );
        touched.add(`data:collection:${collectionId}`);
      }
      const errors = this.currentRoot?.refreshRows(touched) ?? [];
      if (errors.length) console.error("[CatalogPreview] saved:", ...errors);
      this.changed();
    };
  }
  /**
   * ADR-325 Decision 5 (사용자 결정 2) — drop a collection's unsaved changes: every one, or the rows
   * of the given keys (the components' keys). Loaded rows stay; nothing is requested.
   */
  discardChanges(collectionId: string, keys?: readonly string[]): void {
    const store = this.stores.get(collectionId);
    if (!store) return;
    if (keys) {
      const index = this.shownIndex(collectionId);
      store.discard(keys.map((key) => index.get(key)?.key ?? key));
    } else store.discard();
    const errors =
      this.currentRoot?.refreshRows(
        new Set([`data:collection:${collectionId}`]),
      ) ?? [];
    if (errors.length) console.error("[CatalogPreview] discard:", ...errors);
    this.changed();
  }
  /** ADR-325 — how many rows of a collection hold an unsaved change (an unlinked row too). */
  unsavedCount(collectionId: string): number {
    return this.stores.get(collectionId)?.changes.size ?? 0;
  }
  /**
   * ADR-317 Phase 4 (breakdown §5.4) — a collection's rows with a change not saved yet, by the key
   * the bound components read now (`getItemKey` with the binding's value field — a tree's children
   * too): 「new」 (inserted, not saved) or 「dirty」 (its changed fields). A row whose save waits
   * for its answer keeps its mark. Undefined = no changes.
   */
  editMarks(
    collectionId: string,
  ): ReadonlyMap<string, CatalogRowEditMark> | undefined {
    const store = this.stores.get(collectionId);
    if (!store?.changes.size) return undefined;
    const keyField = this.treeFieldKeyOf(collectionId, "value");
    const childrenKey = this.childrenKeyOf(collectionId);
    const shape = this.shapeOf(collectionId);
    const marks = new Map<string, CatalogRowEditMark>();
    const visit = (level: CatalogItems, parent: RowKey | null) =>
      level.forEach((item, index) => {
        const key = levelKey(item, index, parent, shape);
        const change = store.changes.get(key);
        const saved = this.saver.rowState(collectionId, key);
        const fields =
          change?.kind === "update" ? Object.keys(change.fields) : [];
        if (
          saved &&
          (change ||
            saved.status === "pending" ||
            saved.status === "processing")
        )
          // (ADR-324 — a save's verdict on the row: its status, the cells it names.)
          marks.set(itemKey(item, index, keyField), {
            status:
              saved.status === "conflict"
                ? "conflict"
                : saved.status === "pending" || saved.status === "processing"
                  ? "pending"
                  : "failed",
            fields: [
              ...new Set([...fields, ...Object.keys(saved.errors ?? {})]),
            ],
            note: saveNote(saved, fields, this.siteLanguage()),
          });
        else if (change?.kind === "unlinked")
          marks.set(itemKey(item, index, keyField), {
            status: "unlinked",
            fields: [],
          });
        else if (change?.kind === "insert")
          marks.set(itemKey(item, index, keyField), {
            status: "new",
            fields: [],
          });
        else if (change?.kind === "update")
          marks.set(itemKey(item, index, keyField), {
            status: "dirty",
            fields,
          });
        const children = childItemsOf(item, childrenKey);
        if (children) visit(children, key);
      });
    visit(this.collectionItems(collectionId) as CatalogItems, null);
    return marks;
  }
  /** ADR-337 — the Pages system collection (its rows are the project's pages). */
  private isPagesCollection(collectionId: string): boolean {
    return isPagesSystemCollection(
      this.receiver.graph?.getEntry(`data:collection:${collectionId}`),
    );
  }
  /**
   * `useListData.append(value)` — the value's schema fields, with an `id` when the schema has one
   * and the value does not. Every component bound to the collection shows it at once.
   */
  append(
    collectionId: string,
    value: Readonly<Record<string, unknown>>,
    parentKey?: string | null,
    options?: {
      atomic?: boolean;
      insertParent?: InsertParent;
      /** The record whose rule writes (`editScreen`). */
      from?: string;
    },
  ): { ok: boolean; reason?: string; key?: string } {
    return this.edit(
      collectionId,
      (collection, items) => {
        const missing = this.missingParent(collectionId, items, parentKey);
        if (missing) return missing;
        const checked = options?.atomic
          ? this.itemFields(collection, value)
          : undefined;
        if (checked && Object.keys(checked.refused).length)
          return { reason: "일정 필드를 저장할 수 없습니다." };
        const item = checked?.patch ?? this.itemValues(collection, value);
        if (
          (collection.schema ?? []).some((field) => field.key === "id") &&
          (item.id === undefined || item.id === "")
        )
          item.id = `item-${Date.now().toString(36)}-${(this.itemSerial += 1)}`;
        if (parentKey != null && !this.childrenKeyOf(collectionId)) {
          const tree = this.flatTree(
            collectionId,
            this.editHierarchy(collectionId, options?.from),
          );
          if ("reason" in tree) return tree;
          item[tree.field] = tree.valueOf(parentKey);
          return { kind: "append", item, insertParent: options?.insertParent };
        }
        return parentKey == null
          ? { kind: "append", item, insertParent: options?.insertParent }
          : { kind: "append", item, parent: parentKey };
      },
      options?.atomic,
    );
  }
  /**
   * `useListData.insert(index, …)` · `insertBefore(key, …)` · `insertAfter(key, …)` · `prepend(…)`
   * — the value's schema fields as one item there (a new `id` when the schema has one and the value
   * none, as `append`); an unknown key is reported.
   */
  insert(
    collectionId: string,
    at: CatalogListPosition,
    value: Readonly<Record<string, unknown>>,
    parentKey?: string | null,
    /** The record whose rule writes (`editScreen`). */
    from?: string,
  ): { ok: boolean; reason?: string } {
    return this.edit(collectionId, (collection, items) => {
      const missing = this.missingParent(collectionId, items, parentKey);
      if (missing) return missing;
      if (
        typeof at === "object" &&
        !("index" in at) &&
        !this.keysOf(collectionId, items).has(
          "before" in at ? at.before : at.after,
        )
      )
        return {
          reason: `항목 없음: ${"before" in at ? at.before : at.after}`,
        };
      const item = this.itemValues(collection, value);
      if (
        (collection.schema ?? []).some((field) => field.key === "id") &&
        (item.id === undefined || item.id === "")
      )
        item.id = `item-${Date.now().toString(36)}-${(this.itemSerial += 1)}`;
      if (!this.childrenKeyOf(collectionId)) {
        // (A flat hierarchy: the parent is the row's value, and the place is among its siblings —
        //  a place beside a row of a screen that draws the hierarchy takes that row's parent.)
        const beside =
          typeof at === "object" && !("index" in at)
            ? "before" in at
              ? at.before
              : at.after
            : undefined;
        const hierarchy =
          parentKey != null
            ? this.editHierarchy(collectionId, from)
            : beside !== undefined
              ? this.placeHierarchy(collectionId, from)
              : undefined;
        const computed =
          !hierarchy && beside !== undefined
            ? this.computedPlace(collectionId, from)
            : undefined;
        if (
          computed &&
          !computed.sameParent(item, computed.parentValueOf(beside!))
        )
          return { reason: COMPUTED_PARENT_REFUSED };
        if (hierarchy) {
          const tree = this.flatTree(collectionId, hierarchy);
          if ("reason" in tree) return tree;
          item[tree.field] =
            parentKey != null
              ? tree.valueOf(parentKey)
              : tree.parentValueOf(beside!);
          return {
            kind: "insert",
            at:
              parentKey != null && typeof at === "object" && "index" in at
                ? tree.among(tree.valueOf(parentKey), at.index)
                : at,
            item,
          };
        }
      }
      return parentKey == null
        ? { kind: "insert", at, item }
        : { kind: "insert", at, item, parent: parentKey };
    });
  }
  /**
   * `useListData.move(key, toIndex)` · `moveBefore(key, keys)` · `moveAfter(key, keys)` — the items
   * to the position, in their order; an unknown key is reported.
   */
  move(
    collectionId: string,
    keys: readonly string[],
    to: Exclude<CatalogListPosition, "start">,
    toParentKey?: string | null,
    /** The record whose rule writes (`editScreen`). */
    from?: string,
  ): { ok: boolean; reason?: string } {
    return this.edit(collectionId, (_collection, items) => {
      const missingParent = this.missingParent(
        collectionId,
        items,
        toParentKey,
      );
      if (missingParent) return missingParent;
      if (toParentKey != null && keys.includes(toParentKey))
        return { reason: `옮길 항목 ${toParentKey} 가 새 부모다` };
      const present = this.keysOf(collectionId, items);
      const target =
        "index" in to ? undefined : "before" in to ? to.before : to.after;
      const missing = [
        ...keys,
        ...(target === undefined ? [] : [target]),
      ].filter((key) => !present.has(key));
      if (!keys.length) return { reason: "옮길 항목의 key 가 없다" };
      if (missing.length) return { reason: `항목 없음: ${missing.join(", ")}` };
      if (target !== undefined && keys.includes(target))
        return { reason: `옮길 항목 ${target} 가 기준 항목이다` };
      if (!this.childrenKeyOf(collectionId)) {
        // (ADR-351 Decision 5 — a new parent is written to the parent column; a list that draws no
        //  hierarchy only reorders. `null` = the top level.)
        const hierarchy =
          toParentKey != null
            ? this.editHierarchy(collectionId, from)
            : (this.placeHierarchy(collectionId, from) ??
              (toParentKey === null
                ? this.editHierarchy(collectionId, from)
                : undefined));
        const tree = hierarchy && this.flatTree(collectionId, hierarchy);
        // (A screen whose parents are computed: only an order among the same siblings holds.)
        const computed =
          toParentKey == null
            ? this.computedPlace(collectionId, from)
            : undefined;
        if (computed) {
          const parent =
            toParentKey === null
              ? null
              : target !== undefined
                ? computed.parentValueOf(target)
                : undefined;
          if (
            parent !== undefined &&
            keys.some((key) => !computed.isUnder(key, parent))
          )
            return { reason: COMPUTED_PARENT_REFUSED };
        } else if (tree && "reason" in tree) {
          if (
            toParentKey != null ||
            [...this.boundScreens(collectionId).values()].some(Boolean)
          )
            return tree;
        } else if (tree) {
          const parent =
            toParentKey === null
              ? null
              : toParentKey !== undefined
                ? tree.valueOf(toParentKey)
                : target !== undefined
                  ? tree.parentValueOf(target)
                  : undefined;
          if (parent != null && tree.under(parent, keys))
            return { reason: "옮길 항목의 하위 항목은 새 부모가 될 수 없다" };
          const values =
            parent === undefined
              ? []
              : keys
                  .filter((key) => !tree.isUnder(key, parent))
                  .map((key) => ({ key, patch: { [tree.field]: parent } }));
          return {
            kind: "move",
            keys,
            to:
              "index" in to
                ? tree.among(
                    parent === undefined
                      ? tree.parentValueOf(keys[0]!)
                      : parent,
                    to.index,
                    keys,
                  )
                : to,
            ...(values.length ? { values } : {}),
          };
        }
      }
      return toParentKey == null
        ? { kind: "move", keys, to }
        : { kind: "move", keys, to, toParent: toParentKey };
    });
  }
  /**
   * `useListData.update(key, newValue)` — the item whose key is `key` (absent = the value's `id`)
   * takes the value's schema fields; its key fields stay. An unknown key is reported. `fieldId`
   * (ADR-284 Phase 5) names the one field the value's `fieldId` entry writes.
   */
  update(
    collectionId: string,
    key: string | undefined,
    value: Readonly<Record<string, unknown>>,
    fieldId?: string,
  ): { ok: boolean; reason?: string; seq?: number } {
    let unread: string[] = [];
    let system = false;
    const result = this.edit(collectionId, (collection, items) => {
      const target =
        key ?? (value.id === undefined ? undefined : String(value.id));
      if (target === undefined) return { reason: "수정할 항목의 key 가 없다" };
      if (!this.keysOf(collectionId, items).has(target))
        return { reason: `항목 없음: ${target}` };
      let fields = value;
      if (fieldId !== undefined) {
        const field = (collection.schema ?? []).find(
          (item) => item.id === fieldId,
        );
        if (!field) return { reason: `필드 없음: ${fieldId}` };
        fields = { [field.key]: value[fieldId] };
      }
      const { patch, refused } = this.itemFields(collection, fields);
      for (const field of ITEM_KEY_FIELDS) delete patch[field];
      const valueField = this.treeFieldKeyOf(collectionId, "value");
      if (valueField) delete patch[valueField];
      // (The key fields name the row — a value carrying them is not an edit of them.)
      system = Object.keys(refused).some(
        (name) =>
          refused[name] === "system" &&
          name !== valueField &&
          !(ITEM_KEY_FIELDS as readonly string[]).includes(name),
      );
      if (system && !Object.keys(patch).length)
        return { reason: PAGES_CELLS_REFUSED };
      // (ADR-317 사용자 결정 8 — a value its field's type cannot read is not written: the item keeps
      //  its value and the reason comes back. Nothing left to write = refused.)
      unread = Object.keys(refused).filter(
        (name) => refused[name] === "unread",
      );
      if (unread.length && !Object.keys(patch).length)
        return { reason: catalogUnreadReason(unread) };
      return { kind: "update", key: target, patch };
    });
    const reason = unread.length
      ? catalogUnreadReason(unread)
      : system
        ? PAGES_CELLS_REFUSED
        : undefined;
    return result.ok && reason ? { ...result, reason } : result;
  }
  /**
   * ADR-317 Decision 2 — `update` for several items at once (a paste · a fill · a clear): one edit
   * record and one read of the rows again (`edit` — HC5), each item's fields by `update`'s judgment
   * (`itemFields` — HC2). Not written, counted by reason: an item not there (`missing`), its key
   * fields (`keyField`), a field not in the schema (`unknown`), a computed one (`computed`), a value
   * its type cannot read (`unread` — the item keeps its value). The cells written come back.
   * With `atomic`, a rejected field or missing row cancels the entire edit (ADR-323).
   */
  updateMany(
    collectionId: string,
    writes: readonly {
      readonly key: string;
      readonly fields: Readonly<Record<string, unknown>>;
    }[],
    options: { readonly atomic?: boolean; readonly storeKeys?: boolean } = {},
  ): CatalogItemsWrite {
    const skipped: Partial<Record<CatalogItemsWriteSkip, number>> = {};
    const skip = (reason: CatalogItemsWriteSkip, count = 1) => {
      if (count) skipped[reason] = (skipped[reason] ?? 0) + count;
    };
    const merged = new Map<string, Record<string, unknown>>();
    let empty = false;
    const result = this.edit(collectionId, (collection, items) => {
      const keys = this.keysOf(collectionId, items, options.storeKeys);
      const valueField = this.treeFieldKeyOf(collectionId, "value");
      const keyFields = new Set<string>([
        ...ITEM_KEY_FIELDS,
        ...(valueField ? [valueField] : []),
      ]);
      for (const { key, fields } of writes) {
        if (!keys.has(key)) {
          skip(
            "missing",
            Math.max(options.atomic ? 1 : 0, Object.keys(fields).length),
          );
          continue;
        }
        const own: Record<string, unknown> = {};
        for (const [name, field] of Object.entries(fields))
          if (keyFields.has(name)) skip("keyField");
          else own[name] = field;
        const { patch, refused } = this.itemFields(collection, own);
        for (const reason of Object.values(refused)) skip(reason);
        if (Object.keys(patch).length)
          merged.set(key, { ...merged.get(key), ...patch });
      }
      if (options.atomic && Object.keys(skipped).length)
        return { reason: "일부 행 또는 필드를 수정할 수 없습니다." };
      // (Nothing to write: no edit record, no read of the rows.)
      empty = !merged.size;
      if (empty) return { reason: "쓸 칸 없음" };
      return {
        kind: "updateMany",
        storeKeys: options.storeKeys,
        patches: [...merged].map(([key, patch]) => ({ key, patch })),
      };
    });
    if (!result.ok && (!empty || options.atomic))
      return { ok: false, reason: result.reason, written: [], skipped };
    return {
      ok: true,
      ...(result.seq !== undefined ? { seq: result.seq } : {}),
      written: [...merged].flatMap(([key, patch]) =>
        Object.keys(patch).map((field) => ({ key, field })),
      ),
      skipped,
    };
  }
  /** `useListData.remove(...keys)` — `"all"` removes every item; an unknown key is reported. */
  remove(
    collectionId: string,
    keys: readonly string[] | "all",
    options: { readonly storeKeys?: boolean } = {},
  ): { ok: boolean; reason?: string } {
    return this.edit(collectionId, (_collection, items) => {
      if (keys !== "all") {
        const present = this.keysOf(collectionId, items, options.storeKeys);
        const missing = keys.filter((key) => !present.has(key));
        if (!keys.length) return { reason: "삭제할 항목의 key 가 없다" };
        if (missing.length)
          return { reason: `항목 없음: ${missing.join(", ")}` };
      }
      return { kind: "remove", keys, storeKeys: options.storeKeys };
    });
  }
  private itemSerial = 0;
  /** A bound Tree role's schema key, if that collection has the role mapped. */
  private treeFieldKeyOf(
    collectionId: string | undefined,
    role: "children" | "value",
  ): string | undefined {
    const graph = this.graph;
    if (!graph || !collectionId) return undefined;
    const schema =
      this.collections.find((item) => item.id === collectionId)?.schema ?? [];
    for (const id of graph.bindingsOf(`data:collection:${collectionId}`)) {
      const entry = graph.getEntry(id as never);
      const field =
        entry?.kind === "node" ? entry.binding?.fieldMap[role] : undefined;
      if (!field) continue;
      // (Only a Tree's roles key the items — a Text's `value` (a group count's heading, ADR-284)
      // names the field it shows, not the items' key.)
      if (
        definitionTypeName(graph, (entry as NodeEntry).definitionId) !== "Tree"
      )
        continue;
      const fieldId = field.replace(/^data:field:/, "");
      return schema.find((item) => item.id === fieldId)?.key ?? fieldId;
    }
    // (ADR-313 Decision 6 — no Tree names the key: the collection's key field, as the lists key it.)
    if (role === "value") {
      const keyField = this.collections.find(
        (item) => item.id === collectionId,
      )?.keyField;
      if (keyField) return schema.find((item) => item.id === keyField)?.key;
    }
    return undefined;
  }
  private childrenKeyOf(collectionId: string | undefined): string | undefined {
    return this.treeFieldKeyOf(collectionId, "children");
  }
  private hierarchiesOf(collectionId: string) {
    return collectionHierarchies(
      this.collections.find((item) => item.id === collectionId)?.schema,
    );
  }
  /**
   * ADR-351 Decision 5 — the hierarchy each screen bound to a collection draws now (`undefined` =
   * its rows as a flat list), by its record.
   */
  private boundScreens(
    collectionId: string,
  ): Map<string, CollectionHierarchy | undefined> {
    const out = new Map<string, CollectionHierarchy | undefined>();
    const { graph, currentRoot: root } = this;
    if (!graph || !root) return out;
    const schema = this.collections.find(
      (item) => item.id === collectionId,
    )?.schema;
    for (const nodeId of graph.bindingsOf(`data:collection:${collectionId}`)) {
      const entry = graph.getEntry(nodeId as never);
      const fieldMap =
        entry?.kind === "node" ? entry.binding?.fieldMap : undefined;
      for (const recordId of root.recordsOfSource(nodeId))
        out.set(
          recordId,
          boundHierarchy(
            schema,
            root.domInputs.get(recordId)?.ruleId === "Table"
              ? this.tables.tableFieldMap(recordId)
              : fieldMap,
          ),
        );
    }
    return out;
  }
  /** The bound screen an edit comes from: the rule's own record, else the nearest one around it. */
  private editScreen(
    screens: ReadonlyMap<string, CollectionHierarchy | undefined>,
    from: string | undefined,
  ): string | undefined {
    for (
      let id: string | null | undefined = from;
      id;
      id = this.currentRoot?.domInputs.get(id)?.parentId
    )
      if (screens.has(id)) return id;
    return undefined;
  }
  /**
   * The parent column an edit that names a parent writes: the hierarchy its screen draws; from
   * elsewhere (a Button) the one every screen that draws one shows, else — none does — the
   * collection's only writable one. A computed parent is read, not written; no one answer refuses.
   */
  private editHierarchy(
    collectionId: string,
    from: string | undefined,
  ): CollectionHierarchy | { reason: string } {
    const screens = this.boundScreens(collectionId);
    const screen = this.editScreen(screens, from);
    const own = screen === undefined ? undefined : screens.get(screen);
    const shown = own
      ? [own]
      : [
          ...new Map(
            [...screens.values()].flatMap((item) =>
              item ? [[item.key, item] as const] : [],
            ),
          ).values(),
        ];
    const declared = this.hierarchiesOf(collectionId);
    const writable = declared.filter((item) => !item.computed);
    const found = shown.length ? shown : writable;
    if (found.length > 1)
      return { reason: "계층이 둘 이상이라 부모를 쓸 계층을 정할 수 없다" };
    return found[0] && !found[0].computed
      ? found[0]
      : {
          reason: found[0]
            ? COMPUTED_PARENT_REFUSED
            : "부모를 쓸 수 있는 계층이 없는 목록이다",
        };
  }
  /**
   * The hierarchy a place with no parent named (beside a row · an index) is read in: its screen's;
   * from elsewhere the one every bound screen draws. `undefined` = the flat order only.
   */
  private placeHierarchy(
    collectionId: string,
    from: string | undefined,
  ): CollectionHierarchy | undefined {
    const drawn = this.drawnHierarchy(collectionId, from);
    return drawn?.computed ? undefined : drawn;
  }
  /** That hierarchy's rows when its parents are computed — a place there writes no parent. */
  private computedPlace(collectionId: string, from: string | undefined) {
    const drawn = this.drawnHierarchy(collectionId, from);
    const tree = drawn?.computed && this.flatTree(collectionId, drawn);
    return tree && !("reason" in tree) ? tree : undefined;
  }
  private drawnHierarchy(
    collectionId: string,
    from: string | undefined,
  ): CollectionHierarchy | undefined {
    const screens = this.boundScreens(collectionId);
    const screen = this.editScreen(screens, from);
    const drawn =
      screen === undefined ? [...screens.values()] : [screens.get(screen)];
    const first = drawn[0];
    return first && drawn.every((item) => item?.key === first.key)
      ? first
      : undefined;
  }
  /** A flat hierarchy's rows as an edit names them: keys, parent values, sibling places. */
  private flatTree(
    collectionId: string,
    hierarchy: CollectionHierarchy | { reason: string },
  ) {
    if ("reason" in hierarchy) return hierarchy;
    const field = hierarchy.key;
    const keyField = this.treeFieldKeyOf(collectionId, "value");
    const dataKey = this.dataKeyOf(collectionId);
    const cells = (items: CatalogItems): CatalogItems =>
      hierarchy.computed
        ? (withComputedCells(
            items,
            this.requestSchema(collectionId),
          ) as CatalogItems)
        : items;
    const rows = cells(this.collectionItems(collectionId) as CatalogItems).map(
      (row, at) => ({ name: itemKey(row, at, keyField), row }),
    );
    const named = new Map(rows.map((item) => [item.name, item.row]));
    const text = (value: unknown) =>
      value === null || value === undefined ? "" : String(value);
    const byKey = new Map(rows.map(({ row }) => [text(dataKey(row)), row]));
    const rowOf = (name: string) => named.get(name) ?? byKey.get(name);
    return {
      field,
      /** The parent value a child of the item `name` holds (the key's own type). */
      valueOf: (name: string): unknown => {
        const row = rowOf(name);
        return (row && dataKey(row)) ?? name;
      },
      parentValueOf: (name: string): unknown => rowOf(name)?.[field] ?? null,
      /** Whether a new row's own cells put it under `parent`. */
      sameParent: (row: CatalogItems[number], parent: unknown) =>
        text(cells([row])[0]?.[field]) === text(parent),
      /** Whether the item `name` stands under `parent` already (a parent kept is not written). */
      isUnder: (name: string, parent: unknown) =>
        text(rowOf(name)?.[field]) === text(parent),
      /** Whether the row keyed `parent` is one of `names` or under one. */
      under: (parent: unknown, names: readonly string[]) => {
        const moved = new Set(
          names.flatMap((name) => {
            const row = rowOf(name);
            return row ? [text(dataKey(row))] : [];
          }),
        );
        const seen = new Set<string>();
        for (
          let at = text(parent);
          at && !seen.has(at);
          at = text(byKey.get(at)?.[field])
        ) {
          if (moved.has(at)) return true;
          seen.add(at);
        }
        return false;
      },
      /** The place `index` among the children of `parent`, the `moved` ones aside. */
      among: (
        parent: unknown,
        index: number,
        moved: readonly string[] = [],
      ): Exclude<CatalogListPosition, "start"> => {
        const siblings = rows.filter(
          ({ name, row }) =>
            !moved.includes(name) && text(row[field]) === text(parent),
        );
        const next = siblings[index];
        return next ? { before: next.name } : { index: rows.length };
      },
    };
  }
  /** Every key in a collection's items — the tree's, every level. */
  private keysOf(
    collectionId: string,
    _items: readonly unknown[],
    storeKeys = false,
  ): { has(key: string): boolean } {
    const keys = this.shownIndex(collectionId, storeKeys);
    const store = this.stores.get(collectionId);
    return { has: (key) => keys.has(key) || !!store?.knownRow(key) };
  }
  /** A tree edit's parent that is not in the collection, else undefined. */
  private missingParent(
    collectionId: string,
    items: readonly unknown[],
    parentKey: string | null | undefined,
  ): { reason: string } | undefined {
    if (parentKey == null) return undefined;
    if (
      !this.childrenKeyOf(collectionId) &&
      !this.hierarchiesOf(collectionId).length
    )
      return {
        reason: "하위 항목 필드 (자식 배열 또는 계층) 가 없는 목록이다",
      };
    return this.keysOf(collectionId, items).has(parentKey)
      ? undefined
      : { reason: `부모 항목 없음: ${parentKey}` };
  }
  /** A submit in flight until it settles (a `reload` waits for it). */
  trackSubmit<T>(submit: Promise<T>): Promise<T> {
    this.pendingSubmits.add(submit);
    const settled = () => this.pendingSubmits.delete(submit);
    submit.then(settled, settled);
    return submit;
  }
  /**
   * `useAsyncList.reload()` — run the query endpoint that fills the collection (`targetCollection`)
   * after the submits in flight, and show its items: the rules' local edits go (the server holds
   * the items now). A mock collection, or one no endpoint fills, is refused.
   */
  /**
   * The endpoint that fills a collection: the one linked to its id (`targetCollectionId`), else one
   * that names it and is linked to no id (Builder's `dataActions` rule — two collections can share
   * a name). **Why (2026-10-24 review)**: matching the name alone ran the first endpoint of that
   * name.
   */
  private endpointFilling(collection: { id?: string; name?: string }) {
    return this.endpoints.find((item) =>
      item.targetCollectionId
        ? item.targetCollectionId === collection.id
        : item.targetCollection === collection.name,
    );
  }
  /** The query endpoint that fills a collection (`targetCollection`), refusing a mock one. */
  private queryEndpoint(collectionId: string) {
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    if (!collection) throw new Error(`collection 없음: ${collectionId}`);
    if (collection.useMockData)
      throw new Error(
        `${collection.name ?? collectionId} 은 목업 데이터를 쓴다 (API 연결 없음)`,
      );
    const endpoint = this.endpointFilling(collection);
    if (!endpoint)
      throw new Error(
        `${collection.name ?? collectionId} 을 채우는 endpoint 없음`,
      );
    return endpoint;
  }
  /** One `load` of a collection's query endpoint with its load arguments (and a cursor). */
  private async loadPage(
    collectionId: string,
    state: CatalogLoadingState,
    cursor?: string,
  ): Promise<CatalogLoadedPage | undefined> {
    const endpoint = this.queryEndpoint(collectionId);
    const sequence = (this.loadSequence.get(collectionId) ?? 0) + 1;
    this.loadSequence.set(collectionId, sequence);
    // (A session let go takes no answer — ADR-352 Phase 4.)
    const latest = () =>
      !this.disposed && this.loadSequence.get(collectionId) === sequence;
    // (A newer load aborts the one in flight — its late answer is dropped below too.)
    this.loadControllers.get(collectionId)?.abort();
    const controller = new AbortController();
    this.loadControllers.set(collectionId, controller);
    this.setLoadingState(collectionId, state);
    const resolve = this.endpointTemplateFor(collectionId, cursor);
    // ADR-284 Decision 6: the views reading the collection, in the endpoint's query format (with
    // the page the format carries — ADR-291 Decision 6).
    const requestedView = this.uniqueView(collectionId, { cursor });
    const extra = this.viewRequest(collectionId, { cursor });
    // (ADR-325 — the request's identity: the address · body it fetches and the page it asks for.)
    const requestKey: RequestKey =
      endpointRequestKey(endpoint, resolve, cursor, extra) ??
      `${endpoint.id}\u0000${cursor ?? ""}`;
    const at = this.startRequest();
    try {
      await Promise.allSettled([...this.pendingSubmits]);
      if (cursor === undefined) {
        // (Another query: its total is not the last query's.)
        this.loadTotals.delete(collectionId);
        // (ADR-325 — 「the same request」 is the request's key: the address · body it fetches.)
        this.loadedUrls.set(collectionId, requestKey);
      }
      const page = await loadCollectionEndpoint(
        endpoint,
        controller.signal,
        resolve,
        cursor,
        extra,
      );
      // (A newer load started meanwhile — `useAsyncList` aborts this one: its answer is dropped.)
      if (!latest()) return undefined;
      // The first response can change a unit-paired Table from local aggregation
      // to server rows. Only a newly required top/group query needs a second read.
      if (cursor === undefined) {
        const wasOver = this.overLocalCap.has(collectionId);
        const grouped = requestedView?.serialized.body?.group;
        const count =
          page.treeCount ??
          (grouped
            ? undefined
            : (page.total ??
              (Array.isArray(page.items) ? page.items.length : undefined)));
        const over = (count ?? 0) > VIEW_LOCAL_LOAD_CAP;
        if (over) this.overLocalCap.add(collectionId);
        else if (
          !grouped &&
          (!requestedView?.tree || page.treeCount !== undefined)
        )
          this.overLocalCap.delete(collectionId);
        if (!wasOver && over) {
          const next = this.uniqueView(collectionId);
          if (
            next &&
            next.serialized.load !== "all" &&
            ((!requestedView?.tree && next.tree) ||
              (!grouped && next.serialized.body?.group))
          )
            return this.loadPage(collectionId, state);
        }
      }
      if (requestedView && requestedView.serialized.load !== "all") {
        this.loadedViewQueries.set(collectionId, requestedView.query);
        if (requestedView.tree)
          this.loadedTreeFields.set(collectionId, requestedView.tree.field);
        else this.loadedTreeFields.delete(collectionId);
      } else {
        this.loadedViewQueries.delete(collectionId);
        this.loadedTreeFields.delete(collectionId);
      }
      if (page.total !== undefined)
        this.loadTotals.set(collectionId, page.total);
      else if (cursor === undefined) this.loadTotals.delete(collectionId);
      if (cursor === undefined) {
        if (page.totals) this.pathTotals.set(collectionId, page.totals);
        else this.pathTotals.delete(collectionId);
        if (page.serverTime !== undefined)
          this.serverTimes.set(collectionId, page.serverTime);
        else this.serverTimes.delete(collectionId);
      }
      const args = this.loadArguments.get(collectionId) ?? {};
      const { cursor: _previous, ...rest } = args;
      this.loadArguments.set(
        collectionId,
        page.cursor === undefined ? rest : { ...rest, cursor: page.cursor },
      );
      this.loadingStates.set(collectionId, "idle");
      this.failedLoads.delete(collectionId);
      // (ADR-313 Decision 4 — the response in the collection's stored values.)
      const intake = intakeQueryItems(
        page.items,
        this.collections.find((item) => item.id === collectionId),
      );
      const items = (Array.isArray(intake) ? intake : [intake]).filter(
        (item): item is Record<string, unknown> =>
          !!item && typeof item === "object",
      );
      return {
        items,
        at,
        requestKey,
        viewless: !extra,
        // (An order alone leaves every row in the answer.)
        narrowed:
          !!extra &&
          (!requestedView ||
            !!requestedView.tree ||
            requestedView.query.queries.some(
              (query) =>
                query.where.items.length > 0 ||
                !!query.groupBy?.length ||
                !!query.aggregates?.length,
            )),
        ...(page.cursor !== undefined ? { cursor: page.cursor } : {}),
        ...(page.total !== undefined ? { total: page.total } : {}),
        ...(page.selectedKeys !== undefined
          ? { selectedKeys: page.selectedKeys }
          : {}),
      };
    } catch (error) {
      if (!latest()) return undefined;
      this.setLoadingState(collectionId, "error");
      throw error;
    } finally {
      this.endRequest(at);
      if (this.loadControllers.get(collectionId) === controller)
        this.loadControllers.delete(collectionId);
    }
  }
  /**
   * A Table record's state as its rows read it (`catalogTableStateRowSlices` — its sort · search ·
   * column filters, each Column as its field); undefined for a record that is not a Table with a
   * data slice. A Table its endpoint's own `{{ sortDescriptor }}` sorts has no sort here.
   */
  private calendarPeriod(
    recordId: string,
    binding: DataBindingRef,
    collectionId: string,
  ) {
    const root = this.currentRoot;
    const owner = root?.domInputs.get(recordId);
    if (!root || owner?.ruleId !== "EventCalendar" || !this.calendarQuery)
      return undefined;
    const collection = this.collections.find((c) => c.id === collectionId);
    const endpoint =
      collection && !collection.useMockData
        ? this.endpointFilling(collection)
        : undefined;
    const format = endpoint?.querySerialization;
    const bodyless = ["GET", "HEAD"].includes(
      (endpoint?.method ?? "GET").toUpperCase(),
    );
    const { view } = eventCalendarSelectedView(
      owner,
      (id) => root.domInputs.get(id),
      (node) => root.typeOf(node),
      this.readScheduleRuntime,
    );
    return this.calendarQuery.eventCalendarQuery(
      owner,
      binding,
      {
        remote: !!endpoint,
        format: bodyless && format?.kind !== "suffix" ? undefined : format,
      },
      view,
      root.environmentLocale,
      this.readScheduleRuntime?.(owner.id)?.referenceDate,
    );
  }

  /**
   * ADR-342 Decision 9 — a Tree record's open rows: what its rule runtime wrote (`onExpandedChange`),
   * else what it starts with (`expandedKeys` · `defaultExpandedKeys`). The Tree has no table state:
   * the session keeps this list for the child rows a server answers by parent.
   */
  private readonly treeExpansion = new Map<string, readonly string[]>();
  private treeExpandedOf(recordId: string): readonly string[] {
    const held = this.treeExpansion.get(recordId);
    if (held) return held;
    const root = this.currentRoot;
    const record = root?.domInputs.get(recordId);
    return record && root ? catalogGroupExpansion(record, root.typeOf) : [];
  }
  /** A Tree record whose hierarchy its server answers by parent: its slices (the top level, open rows). */
  private treeRecordSlices(recordId: string): CatalogRowSlices | undefined {
    if (!this.tables.tableTreeRequest(recordId)) return undefined;
    const by = this.tables.tableParentField(recordId);
    return {
      tree: { expanded: this.treeExpandedOf(recordId) },
      ...(by ? { treeBy: by } : {}),
    };
  }
  /** The slices of a Tree node (every record drawing it: the union of their open rows). */
  private treeNodeSlices(nodeId: string): CatalogRowSlices | undefined {
    let slices: CatalogRowSlices | undefined;
    this.tables.eachNodeRecord(nodeId, (recordId) => {
      if (this.currentRoot?.domInputs.get(recordId)?.ruleId !== "Tree") return;
      const next = this.treeRecordSlices(recordId);
      if (!next?.tree) return;
      slices = slices
        ? {
            ...slices,
            tree: {
              ...slices.tree!,
              expanded: [
                ...new Set([
                  ...(slices.tree!.expanded as readonly string[]),
                  ...(next.tree.expanded as readonly string[]),
                ]),
              ],
            },
          }
        : next;
    });
    return slices;
  }
  /**
   * ADR-342 Decision 9 — a Tree's open rows changed (its `onExpandedChange`): the children a server
   * answers by parent are asked for the rows now open, and the Tree draws what is answered.
   */
  private expandTree(recordId: string, keys: unknown): void {
    const root = this.currentRoot;
    const record = root?.domInputs.get(recordId);
    if (!root || record?.ruleId !== "Tree" || !Array.isArray(keys)) return;
    this.treeExpansion.set(recordId, keys.map(String));
    // (a Tree of written items in a document without the data unit: no server holds it)
    if (!this.tablesIfReady?.tableTreeRequest(recordId)) return;
    this.loadRouted("filtering");
    const errors = root.refreshNodes(new Set([record.sourceId]));
    if (errors.length) console.error("[CatalogPreview] tree:", ...errors);
  }

  private recordRowSlices(recordId: string): CatalogRowSlices | undefined {
    if (this.currentRoot?.domInputs.get(recordId)?.ruleId === "Tree") {
      // (A Tree its server answers by parent: the top level · open rows. Any other Tree reads as it did —
      //  a filter bar's scope reaches its request through the held state below.)
      const tree = this.treeRecordSlices(recordId);
      if (tree) return tree;
    }
    // (ADR-320 Phase 3 — a list of a filter bar's scope: the scope's tree with its own state.)
    // (ADR-320 Phase 5 — the rows read the tree's relative dates as days; the state keeps them.)
    const held = this.tables.rowTableState(recordId);
    const state =
      held && this.serverSortedTables.has(recordId) ? withoutSort(held) : held;
    // (ADR-315 Phase 5 증분 5g — a grouping · a totals row a server answers: its group query.)
    const grouped = this.tables.tableServes(recordId, "grouping");
    const totals = this.tables.tableServes(recordId, "totals");
    // (ADR-342 §4.3 — a hierarchy its server answers by parent: its rows are the top level.)
    const treeServed = !!this.tables.tableTreeRequest(recordId);
    if (
      !state?.sort?.length &&
      !state?.search &&
      !state?.filters &&
      !grouped &&
      !totals &&
      !treeServed
    )
      return undefined;
    const slices = catalogTableStateRowSlices(
      state ?? CATALOG_NO_TABLE_STATE,
      this.tables.tableColumns(recordId),
      {
        ...this.currentRoot?.domInputs.get(recordId)?.props,
        ...(totals ? { totals: true } : {}),
        // (ADR-342 §4.3 — its rows' tree: the children come under their parents.)
        // (… or a flat hierarchy whose groups · totals a server answers: the aggregates carry the
        //  scope they read — the rows loaded here are group rows, not the tree.)
        ...(treeServed || this.tables.tableParentField(recordId)
          ? { nested: true }
          : {}),
        // (A flat hierarchy's parent field: a totals · group request names its aggregates' scope by it.)
        ...(this.tables.tableParentField(recordId)
          ? { treeBy: this.tables.tableParentField(recordId) }
          : {}),
      },
      this.tables.tableFields(recordId),
    );
    return slices;
  }
  /**
   * A binding's query with a Table's state as its bound view's (`catalogTableStateQueries` — the
   * one translation the request and the served check read). Undefined = no slice, or one that
   * names no field of the rows (they run on the rows here only).
   */
  private stateRowQuery(
    collectionId: string,
    query: CatalogRowQuery,
    slices: CatalogRowSlices | undefined,
    /**
     * ADR-315 Phase 5 증분 5g — the grouping's level its server answers (0 = the group rows, a
     * level past the last = a group's rows); the slices' totals row instead (`"totals"`).
     */
    level: number | "totals" = 0,
  ): CatalogRowQuery | undefined {
    if (!slices) return undefined;
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    const schema = (collection?.schema ?? []).flatMap((field) =>
      field.id && field.key
        ? [{ id: field.id, key: field.key, type: field.type }]
        : [],
    );
    // (The fields the Table's rows have: its view's result fields — a grouped view's.)
    const fields = query.queries.length
      ? viewSchemaAt({ queries: query.queries, schema }, query.queries.length)
      : schema;
    const totals = level === "totals";
    const service = this.collectionRowService(collectionId);
    // (ADR-342 §4.3 — a totals row the response carries is no query: the page's answer has it.)
    if (totals && service.totalsPath) return undefined;
    // (ADR-338 — the reference cells stay out of a server's request: the own fields' part goes.)
    const cells = service.remote
      ? this.referenceCellKeys(collectionId)
      : NO_CELL_KEYS;
    const here = catalogRowsReadCells(
      slices.sorts?.map((sort) => sort.key) ?? [],
      slices.search?.keys ?? [],
      cells,
    );
    slices = catalogOwnFieldSlices(slices, cells);
    const view = catalogRowSlicesView(
      totals ? { ...slices, sorts: undefined } : slices,
      fields,
    );
    // (A slice that names no field of the rows: they run on the rows here only.)
    if (
      !view &&
      (slices.search || slices.where || (!totals && slices.sorts?.length))
    )
      return undefined;
    // (ADR-315 Phase 5 증분 5g — the grouping · the totals row its server answers: a group query.)
    const served = (slice: "grouping" | "totals", fns: readonly unknown[]) =>
      service.remote &&
      !here &&
      catalogTableSliceServable(service, slice, fns).accepts === "whole";
    const groups = slices.groups;
    const grouped = totals
      ? slices.totals &&
        served(
          "totals",
          slices.totals.flatMap((entry) =>
            entry.fn ? [servedAggregateOf({ ...entry, fn: entry.fn })] : [],
          ),
        )
        ? catalogRowTotalsView(
            slices.totals,
            fields,
            slices.treeBy,
            service.format?.unitStates === true,
          )
        : undefined
      : groups?.keys.length &&
          level < groups.keys.length &&
          served("grouping", groups.aggregates.map(servedAggregateOf))
        ? (catalogRowGroupLevelView(
            groups,
            level,
            fields,
            slices.treeBy,
            service.format?.unitStates === true,
          ) ?? null)
        : undefined;
    if (grouped === null || (totals && !grouped)) return undefined;
    if (!view && !grouped) return undefined;
    const stated = catalogTableStateQueries(
      query.queries.length ? query.queries : undefined,
      view,
    );
    return {
      ...query,
      queries: grouped ? catalogTableGroupedQueries(stated, grouped) : stated!,
    };
  }
  /**
   * ADR-284 Decision 6 — the view a collection's query endpoint carries: the one view (by its
   * definition) the bindings of that collection read, when the endpoint names a query format. Two
   * different views on one endpoint are not sent (`MULTI_VIEW` — each filters its loaded rows).
   */
  private serverView(collectionId: string):
    | {
        query: CatalogRowQuery;
        serialized: SerializedViewQuery;
        nodeId: string;
        /** ADR-291 Decision 5 · 6 — the answer is the view's rows, or its grouped result. */
        mode: "rows" | "aggregate";
      }
    | undefined {
    const view = this.uniqueView(collectionId);
    // (ADR-291 — a view the request cannot carry whole (`load: "all"` — a computed field, a
    // grouping a flat format has no parameters for) is not the server's answer: every row is
    // loaded (`loadAll`) and the whole chain runs here.)
    if (!view || view.serialized.load === "all") return undefined;
    return {
      ...view,
      mode: view.serialized.body?.group ? "aggregate" : "rows",
    };
  }
  /**
   * The one view (by its definition) the bindings of a collection read, in its endpoint's query
   * format — what the request carries of it and what it cannot (`warnings` · `load`).
   */
  /**
   * ADR-343 — a list inside a repeated row was read with its item's value: remember the query (its
   * own view — `bindingViews`), and ask the collection's views again when it is a new one.
   */
  private rememberRowQuery(
    collectionId: string,
    ownerId: string,
    query: CatalogRowQuery,
  ): void {
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    if (
      !collection ||
      collection.useMockData ||
      !this.endpointFilling(collection)
    )
      return;
    // (A `!row` reference with no value is not read around an item — the view skips its condition.)
    const unresolved = catalogViewReferences(query.queries).some(
      (ref) =>
        parseRuleValueRef(ref)?.from === "row" &&
        !Object.prototype.hasOwnProperty.call(query.values, ref),
    );
    if (unresolved) return;
    const key = catalogRowQueryKey(query);
    let held = this.rowQueries.get(ownerId);
    if (!held) this.rowQueries.set(ownerId, (held = new Map()));
    const known = held.has(key);
    held.delete(key);
    held.set(key, query);
    if (known || this.rowSyncQueued.has(collectionId)) return;
    this.rowSyncQueued.add(collectionId);
    queueMicrotask(() => {
      this.rowSyncQueued.delete(collectionId);
      this.syncViewLists(collectionId);
    });
  }
  /** The queries of a node's drawn lists (`live` of them — the latest read), in the order read. */
  private rowQueriesOf(
    ownerId: string,
    live: number,
  ): readonly CatalogRowQuery[] {
    const held = this.rowQueries.get(ownerId);
    if (!held?.size) return [];
    while (held.size > Math.max(live, 1))
      held.delete(held.keys().next().value!);
    return [...held.values()];
  }
  /**
   * The views (by their definition and values — the record's instance path resolved) the bindings
   * of a collection read, when its query endpoint names a query format. Undefined = none.
   */
  private bindingViews(collectionId: string):
    | {
        views: Map<
          string,
          {
            query: CatalogRowQuery;
            nodeId: string;
            keys?: SerializedKeyRows;
            tree?: { field: string };
            schedule?: boolean;
            chart?: boolean;
            others?: boolean;
          }
        >;
        collection: CollectionDataSource;
        endpoint: ApiEndpointDefinition;
        format: NonNullable<ApiEndpointDefinition["querySerialization"]>;
        /** A drawn binding reads the collection with no view — its own load stays unfiltered. */
        plain: boolean;
      }
    | undefined {
    const graph = this.graph;
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    if (!graph || !collection || collection.useMockData) return undefined;
    const endpoint = this.endpointFilling(collection);
    const format = endpoint?.querySerialization;
    // (… or whose address says which hierarchy's levels it answers — `serializeViewQueries`.)
    if (
      !endpoint ||
      !format ||
      (format.kind === "none" && typeof format.childTemplateField !== "string")
    )
      return undefined;
    const views = new Map<
      string,
      {
        query: CatalogRowQuery;
        nodeId: string;
        keys?: SerializedKeyRows;
        /** ADR-342 §4.3 — a hierarchy its server answers by parent: the request asks the top level. */
        tree?: { field: string };
        schedule?: boolean;
        /** ADR-327 Decision 9 — a drawn Chart reads it: its pages all load (`syncViewLists`). */
        chart?: boolean;
        /** A list that is not a Chart reads it too. */
        others?: boolean;
      }
    >();
    let plain = false;
    const aroundDone = new Set<string>();
    for (const nodeId of graph.bindingsOf(`data:collection:${collectionId}`)) {
      const entry = graph.getEntry(nodeId as never);
      const binding = entry?.kind === "node" ? entry.binding : undefined;
      if (!binding) continue;
      const viewed = !!binding.view || !!binding.viewId;
      // A template is a different query at each drawn instance occurrence. An unused origin
      // has no request; the Canvas/Preview record path also restores collapsed inner instances.
      const root = this.currentRoot;
      const records = root?.recordsOfSource(nodeId) ?? [];
      for (const recordId of records) {
        const record = root!.domInputs.get(recordId);
        if (!record) continue;
        // (ADR-315 Phase 2 · 3 — a Table record's state (its sort · search · column filters) is
        //  part of its query: the request carries it. A binding without a view is one only while
        //  its Table holds a data slice.)
        const period = this.calendarPeriod(recordId, binding, collectionId);
        const slices =
          period?.request === "send"
            ? { where: period.where }
            : this.recordRowSlices(recordId);
        // (ADR-315 Phase 5 증분 5g — a Table's pinned rows: its page leaves them out.)
        const pinRequest = this.tables.tablePinRequest(recordId);
        const treeRequest = this.tables.tableTreeRequest(recordId);
        if (!viewed && !slices && !pinRequest && !treeRequest) {
          plain = true;
          continue;
        }
        const authoredQuery = viewed
          ? catalogBindingQuery(
              graph,
              binding,
              nodeId,
              this.stateSource(),
              undefined,
              componentInstancePath(record, nodeId),
            )
          : CATALOG_NO_VIEW_QUERY;
        if (!authoredQuery) continue;
        // (ADR-343 — a list inside a repeated row reads the item around it: each row's list is its
        //  own view, the queries the rows were read with — until one is read, the view as authored.)
        const readAround = viewed
          ? this.rowQueriesOf(nodeId, records.length)
          : [];
        // (Every repeated row's record reads the same set of queries: once a node.)
        if (readAround.length && aroundDone.has(nodeId)) continue;
        if (readAround.length) aroundDone.add(nodeId);
        for (const query of readAround.length ? readAround : [authoredQuery]) {
          const stated = this.stateRowQuery(collectionId, query, slices);
          if (!viewed && !stated && !pinRequest && !treeRequest) {
            plain = true;
            continue;
          }
          const base = {
            ...(stated ?? query),
            queries: catalogCountlessViews((stated ?? query).queries),
          };
          const except = pinRequest
            ? { field: pinRequest.field, except: pinRequest.keys }
            : undefined;
          const key = `${catalogRowQueryKey(base)}\u0000${JSON.stringify(except)}\u0000${treeRequest?.field ?? ""}`;
          views.set(key, {
            query: base,
            nodeId,
            ...(except ? { keys: except } : {}),
            ...(treeRequest ? { tree: { field: treeRequest.field } } : {}),
            ...(period?.request === "send" || views.get(key)?.schedule
              ? { schedule: true }
              : {}),
            ...(this.ownerTypeName(nodeId) === "Chart" || views.get(key)?.chart
              ? { chart: true }
              : {}),
            ...(this.ownerTypeName(nodeId) !== "Chart" || views.get(key)?.others
              ? { others: true }
              : {}),
          });
        }
      }
    }
    return views.size
      ? { views, collection, endpoint, format, plain }
      : undefined;
  }
  /**
   * ADR-342 Decision 6 — the collections a request's field path through a reference reads: only for
   * an endpoint that sends such conditions (`referencePaths: dot`); none otherwise (HC5).
   */
  private requestReferences(format: { referencePaths?: unknown }) {
    return format.referencePaths === "dot"
      ? { references: viewRunReferences(this.itemSources()) }
      : {};
  }
  /** ADR-343 — a request's period conditions read the collection's periods at the session's instant. */
  private requestPeriods(collectionId: string) {
    const periods = this.collections.find(
      (item) => item.id === collectionId,
    )?.periods;
    return {
      ...(periods?.length ? { periods } : {}),
      now: this.clockNow,
    };
  }
  /** A view in its endpoint's query format — what the request carries of it and what it cannot. */
  private serializedView(
    collectionId: string,
    read: NonNullable<ReturnType<CatalogPreviewSession["bindingViews"]>>,
    view: {
      query: CatalogRowQuery;
      keys?: SerializedKeyRows;
      tree?: { field: string };
    },
    page?: { cursor?: string },
  ): SerializedViewQuery {
    const serialized = serializeViewQueries(
      read.format,
      {
        queries: view.query.queries,
        schema: this.requestSchema(collectionId),
        resolve: catalogRowQueryResolve(view.query),
        ...this.requestReferences(read.format),
        ...this.requestPeriods(collectionId),
      },
      read.endpoint.method,
      page,
      view.keys || view.tree
        ? {
            ...(view.keys ? { keys: view.keys } : {}),
            // (ADR-342 §4.3 — the page asks the top level of the hierarchy.)
            ...(view.tree
              ? {
                  childrenOf: {
                    field: view.tree.field,
                    parent: null,
                    keyField: this.keyFieldKeyOf(collectionId),
                  },
                }
              : {}),
          }
        : undefined,
      // (ADR-320 Decision 4 — a condition's key the endpoint's own URL already has is not sent.)
      endpointUrlKeys(read.endpoint),
    );
    // (ADR-315 Phase 5 증분 5g — a Table reading every row: what the format carries is sent, the
    //  answer is not the Table's rows — every page loads and its slices run here, §4.3.1.)
    return serialized.load !== "all" &&
      this.tables.collectionTablesReadWhole(collectionId)
      ? { ...serialized, load: "all" }
      : serialized;
  }
  /**
   * The one view the bindings of a collection read, in its endpoint's query format. Views of other
   * conditions are none here — each asks for its own rows (`syncViewLists`, ADR-325 Decision 6).
   */
  private uniqueView(
    collectionId: string,
    page?: { cursor?: string },
  ):
    | {
        query: CatalogRowQuery;
        serialized: SerializedViewQuery;
        nodeId: string;
        others?: boolean;
        /** ADR-342 §4.3 — its request asks the top level of a hierarchy its server answers. */
        tree?: { field: string };
      }
    | undefined {
    const read = this.bindingViews(collectionId);
    // (A binding with no view beside it is another condition — the own load serves that one.)
    if (!read || read.views.size !== 1 || read.plain) return undefined;
    const [view] = [...read.views.values()];
    return {
      query: view!.query,
      nodeId: view!.nodeId,
      ...(view!.others ? { others: true } : {}),
      ...(view!.tree ? { tree: view!.tree } : {}),
      serialized: this.serializedView(collectionId, read, view!, page),
    };
  }
  /**
   * ADR-325 Decision 6 — the views of other conditions the bindings of a collection read, each in
   * its endpoint's query format — a binding with no view counts as one more condition (the own
   * load serves it). Undefined = one view or none (the collection's own load carries it).
   */
  private splitViews(
    collectionId: string,
    page?: { cursor?: string },
  ):
    | Map<
        string,
        {
          query: CatalogRowQuery;
          serialized: SerializedViewQuery;
          nodeId: string;
          tree?: { field: string };
          schedule?: boolean;
          chart?: boolean;
          others?: boolean;
        }
      >
    | undefined {
    const read = this.bindingViews(collectionId);
    if (!read || read.views.size < (read.plain ? 1 : 2)) return undefined;
    return new Map(
      [...read.views].map(([key, view]) => [
        key,
        {
          query: view.query,
          nodeId: view.nodeId,
          ...(view.tree ? { tree: view.tree } : {}),
          schedule: view.schedule,
          chart: view.chart,
          others: view.others,
          serialized: this.serializedView(collectionId, read, view, page),
        },
      ]),
    );
  }
  /**
   * The request parts a collection's view adds (none = the endpoint as authored) — a view loaded
   * whole still sends what the format carries (a `suffix` format's conditions before its grouping).
   */
  private viewRequest(collectionId: string, page?: { cursor?: string }) {
    const view = this.uniqueView(collectionId, page);
    if (!view) return this.pageOnlyRequest(collectionId, page);
    const { params, body } = view.serialized;
    if (!params.length && !body) return undefined;
    return { query: params, ...(body ? { body } : {}) };
  }
  /** ADR-291 — whether a collection's view must see every row before it can be right. */
  /**
   * ADR-327 수리 검증 (Codex 판독 H2) — a numbered page of a collection read with no view: a
   * `suffix` format that declares its page size carries the page number even with no condition to
   * send (it did not — every page asked for page one, a Chart · a Table reading every row stopped
   * at the first). A cursor format's page goes by `{{ cursor }}` · the address, not here.
   */
  private pageOnlyRequest(
    collectionId: string,
    page: { cursor?: string } | undefined,
    whole = this.tables.collectionTablesReadWhole(collectionId),
  ) {
    // (수리 검증 2 — the first page too: its size says whether a next one follows.)
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    return endpointPageRequest(
      collection ? this.endpointFilling(collection) : undefined,
      page,
      whole,
    );
  }
  /**
   * ADR-291 — whether a collection's view must see every row before it can be right. `forOthers`
   * (ADR-327 수리 검증 H1): only a view some list other than a Chart reads — a Chart's own view
   * needing every row is the Charts' whole read (its refusal is theirs, `refuseCharts`).
   */
  private viewLoadsAll(collectionId: string, forOthers = false): boolean {
    const unique = this.uniqueView(collectionId);
    if (unique?.serialized.load === "all" && (!forOthers || unique.others))
      return true;
    const split = this.splitViews(collectionId);
    return (
      !!split &&
      [...split.values()].some(
        (view) => view.serialized.load === "all" && (!forOthers || view.others),
      )
    );
  }
  /**
   * ADR-325 Decision 6 — whether an answer holds every row of its query: its total says so, or the
   * endpoint declares its pages (a cursor · a page number) and the last page named no next one. An
   * answer with neither is not known to be whole (a server may cut it at its default size).
   */
  private answerComplete(
    collectionId: string,
    cursor: string | undefined,
    total: number | undefined,
    count: number,
  ): boolean {
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    return endpointAnswerComplete(
      collection ? this.endpointFilling(collection) : undefined,
      cursor,
      total,
      count,
    );
  }
  /**
   * ADR-325 Decision 6 — the collection's whole rows are here: its own rows (no endpoint fills it),
   * or its own load carried no view and holds every row (`answerComplete`). Then a view of other
   * conditions runs on them here — no request.
   */
  private wholeComplete(collectionId: string): boolean {
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    const endpoint =
      collection && !collection.useMockData
        ? this.endpointFilling(collection)
        : undefined;
    if (!endpoint) return true;
    if (!this.viewlessLoads.has(collectionId)) return false;
    // (ADR-351 Decision 7 — an address with the parent in it, asked with none: the top level only.)
    if (
      typeof endpoint.querySerialization?.childTemplateField === "string" &&
      endpointReadsTemplate(endpoint, "parentKey")
    )
      return false;
    const list = this.mainLists.get(collectionId);
    return this.answerComplete(
      collectionId,
      this.loadArguments.get(collectionId)?.cursor,
      this.loadTotals.get(collectionId),
      list
        ? this.storeOf(collectionId).answeredLength(list)
        : this.collectionItems(collectionId).length,
    );
  }
  /**
   * ADR-325 Decision 6 — each view of other conditions asks for its own rows (its first page, the
   * endpoint's format), a few requests at a time; a view whose request did not change is not asked
   * again, a view gone takes its list with it. With the whole rows here none is asked (the views run
   * on them). A late answer of a request another one replaced is dropped.
   */
  /**
   * `again` — a reload: every view list asks again, its request unchanged or not. `quiet` — an interval's: nobody
   * waits, so a failure stands till its answer (ADR-352 Phase 7).
   */
  private syncViewLists(
    collectionId: string,
    again = false,
    quiet = false,
  ): void {
    // (The collection's own load in flight may bring the whole rows: it asks again when it ends.)
    if (this.loadControllers.has(collectionId)) return;
    const held =
      this.viewLists.get(collectionId) ?? new Map<string, CatalogViewList>();
    const split = this.wholeComplete(collectionId)
      ? undefined
      : this.splitViews(collectionId);
    const store = this.storeOf(collectionId);
    const drop = (key: string) => {
      const entry = held.get(key);
      entry?.controller.abort();
      if (entry?.listKey) this.dropStoreList(collectionId, entry.listKey);
      held.delete(key);
    };
    for (const key of [...held.keys()])
      if (!split?.has(key) || split.get(key)!.serialized.load === "all")
        drop(key);
    if (!split) {
      this.viewLists.delete(collectionId);
      return;
    }
    this.viewLists.set(collectionId, held);
    const endpoint = this.queryEndpoint(collectionId);
    let rowsShown = false;
    /** One view's own request and list (`ADR-325` Decision 6). */
    const start = (
      key: string,
      view: CatalogSplitView,
      requestKey: RequestKey,
      extra: CatalogViewExtra,
      resolve: ReturnType<CatalogPreviewSession["endpointTemplateFor"]>,
      entry: CatalogViewList | undefined,
    ): void => {
      entry?.controller.abort();
      const next: CatalogViewList = {
        key,
        ...(view.tree ? { tree: view.tree.field } : {}),
        requestKey,
        // (수리 검증 M2 — the whole read starts now: a sync meanwhile does not ask again.)
        ...(view.chart ? { whole: true, completing: true } : {}),
        query: view.query,
        mode: view.serialized.body?.group ? "aggregate" : "rows",
        warnings: view.serialized.warnings.length,
        controller: new AbortController(),
        ...(entry?.listKey ? { listKey: entry.listKey } : {}),
        ...keptFailure(entry),
      };
      held.set(key, next);
      // (수리 검증 2 — a list with rows that a Chart now reads whole: the Chart drew its first page;
      //  it reads again — marked 「loading」 until the rest comes.)
      if (view.chart && entry?.listKey) rowsShown = true;
      // (A view list dropped meanwhile — another sync, the whole rows here — takes no answer.)
      const current = () =>
        this.viewLists.get(collectionId) === held && held.get(key) === next;
      void this.viewRequests(async () => {
        if (!current()) return;
        const at = this.startRequest();
        try {
          await Promise.allSettled([...this.pendingSubmits]);
          const first = await loadCollectionEndpoint(
            endpoint,
            next.controller.signal,
            resolve,
            undefined,
            extra,
          );
          // (ADR-327 Decision 9 — a view a drawn Chart reads is its query: every page, as a
          //  schedule's period — past the cap the list fails and its readers show nothing.)
          const complete =
            view.schedule && this.calendarQuery
              ? this.calendarQuery.completeSchedulePages
              : view.chart
                ? catalogCompletePages
                : undefined;
          const whole = () =>
            complete!(
              first,
              VIEW_LOCAL_LOAD_CAP,
              (cursor) => {
                const serial = this.splitViews(collectionId, {
                  cursor,
                })?.get(key)?.serialized;
                if (!current() || !serial)
                  throw new Error("일정 조회가 교체됐습니다.");
                return loadCollectionEndpoint(
                  endpoint,
                  next.controller.signal,
                  this.endpointTemplateFor(collectionId, cursor),
                  cursor,
                  { query: serial.params, body: serial.body },
                );
              },
              { inferredNextPage: catalogEndpointInfersNextPage(endpoint) },
            );
          let page = first;
          let chartRefused: "refused" | "failed" | undefined;
          if (complete && !view.schedule)
            try {
              page = await whole();
            } catch (error) {
              if (!current()) return;
              // (ADR-327 사용자 결정 2 — the Charts are refused; the first page stays for the
              //  list's other readers, a ListBox reading the same view.)
              chartRefused =
                error instanceof CatalogPagesOverCapError
                  ? "refused"
                  : "failed";
              console.warn(
                `[CatalogPreview] ${collectionId}: a Chart draws every row of its view — the pages did not all come; the Chart shows nothing.`,
                error,
              );
            }
          else if (complete) page = await whole();
          if (!current()) return;
          const intake = intakeQueryItems(
            page.items,
            this.collections.find((item) => item.id === collectionId),
          );
          const items = (Array.isArray(intake) ? intake : [intake]).filter(
            (item): item is Record<string, unknown> =>
              !!item && typeof item === "object",
          );
          const dataKey = this.dataKeyOf(collectionId);
          store.accept(requestKey, items, {
            at,
            keyOf: (row) => {
              const own = dataKey(row);
              return own === undefined ? undefined : String(own);
            },
            keyless: "answer",
            ...(page.cursor !== undefined ? { cursor: page.cursor } : {}),
            ...(page.total !== undefined ? { total: page.total } : {}),
          });
          const listKey: ListKey = `view\u0000${key}`;
          if (next.listKey && next.listKey !== listKey)
            this.dropStoreList(collectionId, next.listKey);
          store.startList(listKey, requestKey);
          next.listKey = listKey;
          next.cursor = page.cursor;
          next.total = page.total;
          next.count = items.length;
          next.totals = first.totals;
          next.completing = false;
          next.failed = false;
          next.chartRefused = chartRefused;
          const errors =
            this.currentRoot?.refreshRows(
              new Set([`data:collection:${collectionId}`]),
            ) ?? [];
          if (errors.length)
            console.error("[CatalogPreview] views:", ...errors);
          this.changed();
          // (A hierarchy's top level as a view list: its open parents' children are asked now; a
          //  Table's groups as one: its open groups' rows.)
          if (view.tree) void this.syncChildRows(collectionId);
          else if (view.query.queries.at(-1)?.groupBy)
            void this.syncGroupRows(collectionId);
        } catch (error) {
          if (current() && !next.controller.signal.aborted) {
            console.warn(
              `[CatalogPreview] ${collectionId} 의 보기 조회를 읽지 못했다:`,
              error,
            );
            this.failViewList(collectionId, next);
            const errors =
              this.currentRoot?.refreshRows(
                new Set([`data:collection:${collectionId}`]),
              ) ?? [];
            if (errors.length)
              console.error("[CatalogPreview] views:", ...errors);
            this.changed();
          }
        } finally {
          this.endRequest(at);
        }
      });
    };
    /** Views of the rows of a repeated list that one request can ask together (`startRowBatches`). */
    const members: RowBatchMember[] = [];
    for (const [key, view] of split) {
      if (view.serialized.load === "all") continue;
      const { params, body } = view.serialized;
      const extra =
        params.length || body
          ? { query: params, ...(body ? { body } : {}) }
          : undefined;
      const resolve = this.endpointTemplateFor(collectionId);
      const requestKey = endpointRequestKey(
        endpoint,
        resolve,
        undefined,
        extra,
      );
      if (!requestKey) continue;
      const last = held.get(key);
      // (ADR-327 — a list another reader asked for page by page: a Chart reading it now needs all.)
      if (
        !again &&
        last?.requestKey === requestKey &&
        (!view.chart || last.whole)
      )
        continue;
      const entry =
        last && !(quiet && last.requestKey === requestKey)
          ? { ...last, failed: false, chartRefused: undefined }
          : last;
      // (Its readers said 「failed」 — ADR-352 Phase 7.)
      if (last?.failed && !entry?.failed) rowsShown = true;
      const batch =
        !view.chart && !view.schedule
          ? catalogRowBatchOf(view.query)
          : undefined;
      if (batch && view.serialized.load !== "all") {
        members.push({ key, view, requestKey, extra, resolve, entry, batch });
        continue;
      }
      start(key, view, requestKey, extra, resolve, entry);
    }
    this.startRowBatches(collectionId, held, members, start);
    if (rowsShown)
      queueMicrotask(() => {
        if (this.viewLists.get(collectionId) !== held) return;
        const errors =
          this.currentRoot?.refreshRows(
            new Set([`data:collection:${collectionId}`]),
          ) ?? [];
        if (errors.length) console.error("[CatalogPreview] views:", ...errors);
        this.changed();
      });
  }
  /**
   * ADR-343 Phase 2 후속 — the views of the repeated rows of one list (same view, another item's
   * value) are asked in one request per `oneOfLimit` values (`<field> oneOf [values]`) when the
   * endpoint's format carries it, and the answer is split back to each item (`splitRowBatch`).
   * Every part must come before any list shows rows (HC1): one that fails fails them all; an
   * answer past the cap goes back to a request each. Views that cannot be asked together (one
   * item · a format that cannot carry the list) are asked as before.
   */
  private startRowBatches(
    collectionId: string,
    held: Map<string, CatalogViewList>,
    members: readonly RowBatchMember[],
    start: (
      key: string,
      view: CatalogSplitView,
      requestKey: RequestKey,
      extra: CatalogViewExtra,
      resolve: ReturnType<CatalogPreviewSession["endpointTemplateFor"]>,
      entry: CatalogViewList | undefined,
    ) => void,
  ): void {
    const shapes = new Map<string, RowBatchMember[]>();
    for (const member of members) {
      const group = shapes.get(member.batch.shape);
      if (group) group.push(member);
      else shapes.set(member.batch.shape, [member]);
    }
    const each = (group: readonly RowBatchMember[]) => {
      for (const m of group)
        start(m.key, m.view, m.requestKey, m.extra, m.resolve, m.entry);
    };
    for (const group of shapes.values())
      if (
        group.length < 2 ||
        !this.runRowBatch(collectionId, held, group, each)
      )
        each(group);
  }
  /** A view's own request failed: its readers say so, and its rows from before are no answer to show again. */
  private failViewList(collectionId: string, list: CatalogViewList): void {
    list.failed = true;
    if (list.listKey) this.dropStoreList(collectionId, list.listKey);
    delete list.listKey;
  }
  /** One shape's views asked together — whether they were (false = ask them one by one). */
  private runRowBatch(
    collectionId: string,
    held: Map<string, CatalogViewList>,
    group: readonly RowBatchMember[],
    fallback: (group: readonly RowBatchMember[]) => void,
  ): boolean {
    const read = this.bindingViews(collectionId);
    const collection = read?.collection;
    if (!read || !collection) return false;
    const rep = group[0]!;
    // (The field compared: a plain text · number field — an answer is split back by its value.)
    const fieldId = rep.batch.field.replace(/^data:field:/, "");
    const field = (collection.schema ?? []).find((item) => item.id === fieldId);
    if (
      !field?.key ||
      !["string", "reference", "number"].includes(field.type ?? "string")
    )
      return false;
    const usable = group.filter((m) => rowBatchValueIsPlain(m.batch.value));
    if (usable.length < 2) return false;
    const rest = group.filter((m) => !usable.includes(m));
    const byValue = new Map<string, RowBatchMember[]>();
    for (const m of usable) {
      const at = `${typeof m.batch.value}:${m.batch.value}`;
      const same = byValue.get(at);
      if (same) same.push(m);
      else byValue.set(at, [m]);
    }
    if (byValue.size < 2) return false;
    const values = [...byValue.values()].map((same) => same[0]!.batch.value);
    const limit = read.format.oneOfLimit;
    const size = limit !== undefined && limit > 0 ? limit : values.length;
    const plans: { query: CatalogRowQuery; serialized: SerializedViewQuery }[] =
      [];
    for (let at = 0; at < values.length; at += size) {
      const query = catalogRowBatchQuery(
        rep.view.query,
        rep.batch,
        values.slice(at, at + size),
      );
      const serialized = this.serializedView(collectionId, read, { query });
      // (A request that cannot carry the list — `ONE_OF_LIMIT` · another unsent condition · a view
      //  read whole — is no request for many items.)
      if (
        serialized.load === "all" ||
        serialized.warnings.length > rep.view.serialized.warnings.length ||
        (!serialized.params.length && !serialized.body)
      )
        return false;
      plans.push({ query, serialized });
    }
    const extraOf = (serialized: SerializedViewQuery): CatalogViewExtra =>
      serialized.params.length || serialized.body
        ? {
            query: serialized.params,
            ...(serialized.body ? { body: serialized.body } : {}),
          }
        : undefined;
    const endpoint = read.endpoint;
    // (An answer that names neither a next page nor a total may be cut at the server's default
    //  size: its rows split by item would show a short list as whole — ask each item alone.)
    if (
      !catalogEndpointDeclaresPages(endpoint) &&
      !catalogEndpointDeclaresTotal(endpoint)
    )
      return false;
    const store = this.storeOf(collectionId);
    // (Each view's list stands from now: its readers show 「loading」 till the answer.)
    const listOf = new Map<RowBatchMember, CatalogViewList>();
    const batch = new AbortController();
    for (const m of usable) {
      m.entry?.controller.abort();
      const next: CatalogViewList = {
        key: m.key,
        requestKey: m.requestKey,
        query: m.view.query,
        mode: "rows",
        warnings: m.view.serialized.warnings.length,
        controller: new AbortController(),
        ...(m.entry?.listKey ? { listKey: m.entry.listKey } : {}),
        ...keptFailure(m.entry),
      };
      held.set(m.key, next);
      listOf.set(m, next);
      // (The request goes on while any list wants it.)
      next.controller.signal.addEventListener("abort", () => {
        if (
          [...listOf.values()].every((list) => list.controller.signal.aborted)
        )
          batch.abort();
      });
    }
    const current = (m: RowBatchMember) =>
      this.viewLists.get(collectionId) === held &&
      held.get(m.key) === listOf.get(m);
    const refresh = () => {
      const errors =
        this.currentRoot?.refreshRows(
          new Set([`data:collection:${collectionId}`]),
        ) ?? [];
      if (errors.length) console.error("[CatalogPreview] views:", ...errors);
      this.changed();
    };
    void (async () => {
      const at = this.startRequest();
      try {
        await Promise.allSettled([...this.pendingSubmits]);
        const resolve = this.endpointTemplateFor(collectionId);
        const load = (plan: (typeof plans)[number]) =>
          this.viewRequests(async () => {
            if (batch.signal.aborted) throw new Error("aborted");
            const first = await loadCollectionEndpoint(
              endpoint,
              batch.signal,
              resolve,
              undefined,
              extraOf(plan.serialized),
            );
            // A total-only endpoint must actually supply the count for this query.
            if (
              !catalogEndpointDeclaresPages(endpoint) &&
              first.total === undefined
            )
              throw new CatalogPagesIncompleteError(
                "조회 응답에 전체 행 수가 없습니다.",
              );
            const page = await catalogCompletePages(
              first,
              VIEW_LOCAL_LOAD_CAP,
              (cursor) =>
                loadCollectionEndpoint(
                  endpoint,
                  batch.signal,
                  this.endpointTemplateFor(collectionId, cursor),
                  cursor,
                  extraOf(
                    this.serializedView(
                      collectionId,
                      read,
                      { query: plan.query },
                      { cursor },
                    ),
                  ),
                ),
              { inferredNextPage: catalogEndpointInfersNextPage(endpoint) },
            );
            return Array.isArray(page.items) ? page.items : [];
          });
        // A short answer is retriable only once every sibling has succeeded or
        // also proved short. A hard failure always fails the entire group.
        const answers = await Promise.all(
          plans.map((plan) =>
            load(plan).catch((error: unknown) => {
              if (
                error instanceof CatalogPagesOverCapError ||
                error instanceof CatalogPagesIncompleteError
              )
                return undefined;
              throw error;
            }),
          ),
        );
        const live = usable.filter(current);
        if (!live.length) return;
        const intakeRows = (raw: unknown[]) => {
          const intake = intakeQueryItems(raw, collection);
          return (Array.isArray(intake) ? intake : [intake]).filter(
            (item): item is Record<string, unknown> =>
              !!item && typeof item === "object",
          );
        };
        const schema = this.requestSchema(collectionId);
        const complete =
          answers.every((items) => items !== undefined) &&
          answers.reduce((count, items) => count + items.length, 0) <=
            VIEW_LOCAL_LOAD_CAP;
        // Re-ask per item under the same publication barrier. Starting separate
        // lists here would expose partial results if one of the retries failed.
        const rows = complete
          ? splitRowBatch(
              intakeRows(answers.flat()),
              fieldId,
              live.map((m) => ({
                value: m.batch.value,
                input: {
                  queries: m.view.query.queries,
                  schema,
                  resolve: catalogRowQueryResolve(m.view.query),
                  ...this.requestPeriods(collectionId),
                },
              })),
            )
          : await Promise.all(
              live.map(async (m) => intakeRows(await load(m.view))),
            );
        const dataKey = this.dataKeyOf(collectionId);
        live.forEach((m, index) => {
          if (!current(m)) return;
          const next = listOf.get(m)!;
          const own = rows[index]! as readonly Record<string, unknown>[];
          store.accept(m.requestKey, own, {
            at,
            keyOf: (row) => {
              const key = dataKey(row);
              return key === undefined ? undefined : String(key);
            },
            keyless: "answer",
            total: own.length,
          });
          const listKey: ListKey = `view\u0000${m.key}`;
          if (next.listKey && next.listKey !== listKey)
            this.dropStoreList(collectionId, next.listKey);
          store.startList(listKey, m.requestKey);
          next.listKey = listKey;
          next.failed = false;
          next.cursor = undefined;
          next.total = own.length;
          next.count = own.length;
        });
        refresh();
      } catch (error) {
        if (batch.signal.aborted) return;
        const live = usable.filter(current);
        if (!live.length) return;
        console.warn(
          `[CatalogPreview] ${collectionId} 의 묶음 조회를 읽지 못했다:`,
          error,
        );
        for (const m of live) this.failViewList(collectionId, listOf.get(m)!);
        refresh();
      } finally {
        this.endRequest(at);
      }
    })();
    // (The views that could not be asked together go on as they did.)
    fallback(rest);
    return true;
  }
  /** The view list (`syncViewLists`) that answers a binding's query, else undefined. */
  private viewListOf(
    collectionId: string,
    asked: CatalogRowQuery,
    /** ADR-342 §4.3 — the hierarchy whose top level the reader asks (none = a plain view). */
    tree?: string,
  ): CatalogViewList | undefined {
    for (const entry of this.viewLists.get(collectionId)?.values() ?? []) {
      const depth = entry.query.queries.length;
      if (
        (entry.tree ?? "") === (tree ?? "") &&
        catalogRowQueryKey(entry.query) === catalogRowQueryKey(asked, depth) &&
        asked.queries.slice(depth).every(catalogCountOnlyView)
      )
        return entry;
    }
    return undefined;
  }
  /**
   * The collection's rows must all be here before its readers are right: its view runs here
   * (ADR-291), or a Table reads every row (ADR-315 Phase 5 증분 5g — `tableReadsWhole`).
   */
  private loadsWhole(collectionId: string): boolean {
    return (
      this.wholeForOthers(collectionId) ||
      this.viewLoadsAll(collectionId) ||
      this.chartReadsWhole(collectionId)
    );
  }
  /** The keys of a collection's reference cells (`team.name`) — a request names none of them. */
  private referenceCellKeys(
    collectionId: string | undefined,
  ): ReadonlySet<string> {
    const sourceOf = (id: string | undefined) =>
      this.collections.find((item) => item.id === id);
    const schema = sourceOf(collectionId)?.schema;
    if (!schema?.some(fieldReferenceOf)) return NO_CELL_KEYS;
    return new Set(
      referenceCellFields(schema, (id) => {
        const target = sourceOf(id);
        return target && { rows: [], schema: viewRunSchema(target.schema) };
      }).map((field) => field.key),
    );
  }
  /**
   * ADR-338 사용자 결정 5 — the target rows of a drawn list's references load with that list: every
   * page, with no view and no search (a row not among them would read as gone), as a list of their
   * own — the collection's own one stays what its readers ask for. An endpoint that can only answer
   * every row (no pages · no query format · no `{{ filterText }}`) needs none: the own load is the
   * whole. Not for levels asked one by one, nor where the author left the load to a rule (`manual`).
   * Past the cap · a page that did not come: the rows that came stay, marked `partial`.
   */
  private syncReferenceList(collectionId: string, again = false): void {
    const held = this.referenceLists.get(collectionId);
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    const endpoint =
      collection && !collection.useMockData
        ? this.endpointFilling(collection)
        : undefined;
    const format = endpoint?.querySerialization;
    const apart =
      !!endpoint &&
      (this.pages(collectionId) ||
        endpointReadsTemplate(endpoint, "filterText") ||
        (!!format && format.kind !== "none")) &&
      !endpointReadsTemplate(endpoint, "parentKey") &&
      executionModeOf(this.executionPolicyOf(collectionId)) !== "manual" &&
      this.referenceReads(collectionId);
    const resolveAt = (cursor?: string) =>
      this.endpointTemplateFor(collectionId, cursor, {
        filterText: undefined,
        sortDescriptor: undefined,
      });
    const extraAt = (cursor?: string) =>
      this.pageOnlyRequest(collectionId, { cursor }, true);
    const requestKey = apart
      ? endpointRequestKey(endpoint!, resolveAt(), undefined, extraAt())
      : undefined;
    if (!requestKey) {
      if (!held) return;
      held.controller.abort();
      this.referenceLists.delete(collectionId);
      this.dropStoreList(collectionId, REFERENCE_LIST);
      this.refreshReferences(collectionId);
      return;
    }
    if (!again && held?.requestKey === requestKey) return;
    held?.controller.abort();
    const next: NonNullable<typeof held> = {
      requestKey,
      controller: new AbortController(),
      ...(held?.listed ? { listed: held.listed } : {}),
      ...(held?.partial ? { partial: true } : {}),
    };
    this.referenceLists.set(collectionId, next);
    const current = () => this.referenceLists.get(collectionId) === next;
    void this.viewRequests(async () => {
      if (!current()) return;
      const at = this.startRequest();
      const came: unknown[] = [];
      const pageAt = async (cursor?: string) => {
        if (!current()) throw new Error("참조 조회가 교체됐습니다.");
        const page = await loadCollectionEndpoint(
          endpoint!,
          next.controller.signal,
          resolveAt(cursor),
          cursor,
          extraAt(cursor),
        );
        if (Array.isArray(page.items)) came.push(...page.items);
        else if (page.items != null) came.push(page.items);
        return page;
      };
      let partial = false;
      try {
        await Promise.allSettled([...this.pendingSubmits]);
        const first = await pageAt();
        try {
          await catalogCompletePages(first, VIEW_LOCAL_LOAD_CAP, pageAt, {
            inferredNextPage: catalogEndpointInfersNextPage(endpoint!),
          });
        } catch (error) {
          if (!current()) return;
          partial = true;
          console.warn(
            `[CatalogPreview] ${collectionId}: a reference points at it and its rows did not all come; the values of the others are empty.`,
            error,
          );
        }
        if (!current()) return;
        const intake = intakeQueryItems(
          came,
          this.collections.find((item) => item.id === collectionId),
        );
        const items = (Array.isArray(intake) ? intake : [intake]).filter(
          (item): item is Record<string, unknown> =>
            !!item && typeof item === "object",
        );
        const store = this.storeOf(collectionId);
        const dataKey = this.dataKeyOf(collectionId);
        // (Its own answer's name: the collection's own load may have asked the same address.)
        const answer: RequestKey = `${REFERENCE_LIST}\u0000${requestKey}`;
        store.accept(answer, items, {
          at,
          keyOf: (row) => {
            const own = dataKey(row);
            return own === undefined ? undefined : String(own);
          },
          keyless: "answer",
        });
        if (next.listed !== answer) {
          this.dropStoreList(collectionId, REFERENCE_LIST);
          store.startList(REFERENCE_LIST, answer);
        }
        next.listed = answer;
        // (ADR-351 Decision 7 — a server answering by parent may give its top level only, and its
        //  `total` counts that level.)
        next.partial =
          partial ||
          (endpointAnswersByParent(endpoint!) &&
            !!collectionHierarchies(collection!.schema).length);
        this.refreshReferences(collectionId);
      } catch (error) {
        if (current() && !next.controller.signal.aborted)
          console.warn(
            `[CatalogPreview] ${collectionId} 의 참조 대상을 읽지 못했다:`,
            error,
          );
      } finally {
        this.endRequest(at);
      }
    });
  }
  /** The lists whose references read `collectionId` read again (the root knows them by the target). */
  private refreshReferences(collectionId: string): void {
    const errors =
      this.currentRoot?.refreshRows(
        new Set([`data:collection:${collectionId}`]),
      ) ?? [];
    if (errors.length) console.error("[CatalogPreview] references:", ...errors);
    this.changed();
  }
  /** Whether a drawn list's collection points at this one (a reference field). */
  private referenceReads(collectionId: string): boolean {
    const graph = this.graph;
    const root = this.currentRoot;
    if (!graph || !root) return false;
    return this.collections.some(
      (item) =>
        !!item.id &&
        !!item.schema?.some((field) => {
          // (ADR-351 Decision 7 — a hierarchy points at its own rows, read from the ones here.)
          const reference = fieldReferenceOf(field);
          return (
            !reference?.hierarchy && reference?.collectionId === collectionId
          );
        }) &&
        [...graph.bindingsOf(`data:collection:${item.id}`)].some(
          (nodeId) => root.recordsOfSource(nodeId).length > 0,
        ),
    );
  }
  /** The whole rows are needed by a view here, a Table or a schedule — not only by Charts. */
  private wholeForOthers(collectionId: string): boolean {
    return (
      this.viewLoadsAll(collectionId, true) ||
      this.tables.collectionTablesReadWhole(collectionId) ||
      this.scheduleReadsWhole(collectionId)
    );
  }
  /**
   * ADR-327 Decision 9 (F11) — a drawn Chart reading the collection's own list (no view list of
   * its own — those page themselves, `syncViewLists`): a Chart draws every row of its query, so its
   * pages load — up to the local cap, past it the Chart is refused (사용자 결정 2), not its
   * neighbours (`refuseCharts`).
   */
  private chartReadsWhole(collectionId: string): boolean {
    const graph = this.graph;
    const root = this.currentRoot;
    if (!graph || !root) return false;
    const split = this.splitViews(collectionId);
    for (const nodeId of graph.bindingsOf(`data:collection:${collectionId}`)) {
      if (this.ownerTypeName(nodeId) !== "Chart") continue;
      if (!root.recordsOfSource(nodeId).length) continue;
      const entry = graph.getEntry(nodeId as never);
      const binding = entry?.kind === "node" ? entry.binding : undefined;
      if (split && (binding?.view || binding?.viewId)) continue;
      return true;
    }
    return false;
  }
  /**
   * ADR-327 사용자 결정 2 — a whole read only Charts need, past the cap or not going on: the Charts
   * show nothing and say so (`notice: "refused"`); the collection's loaded rows · next cursor stay
   * for its other lists (a Table's first page and 「더 보기」).
   */
  private refuseCharts(
    collectionId: string,
    why: number | "cursorUnsendable" | "noProgress" | "incomplete",
  ): void {
    this.chartRefusals.set(collectionId, why);
    console.warn(
      `[CatalogPreview] ${collectionId}: a Chart draws every row of its query — ${
        typeof why === "number"
          ? `${why} rows is past the ${VIEW_LOCAL_LOAD_CAP} cap`
          : "the pages did not all come"
      }; the Chart shows nothing.`,
    );
    const errors =
      this.currentRoot?.refreshRows(
        new Set([`data:collection:${collectionId}`]),
      ) ?? [];
    if (errors.length) console.error("[CatalogPreview] charts:", ...errors);
    this.changed();
  }
  /** ADR-327 — collections whose whole read only Charts needed and that was refused, with why. */
  readonly chartRefusals = new Map<
    string,
    number | "cursorUnsendable" | "noProgress" | "incomplete"
  >();
  /**
   * The request asked now has not answered: the collection's rows are another request's, or the same one's
   * from before (ADR-352 Phase 4). A retry after a failure is that too — its rows are no new answer.
   */
  private unanswered(collectionId: string): boolean {
    // (In flight, whatever it says of itself: an interval asks quietly — `idle`. A next page is no other answer.)
    if (
      this.loadControllers.has(collectionId) &&
      this.loadingStates.get(collectionId) !== "loadingMore"
    )
      return true;
    const asked = this.loadedUrls.get(collectionId);
    const main = this.mainLists.get(collectionId);
    return !!asked && !!main && main !== `main\u0000${asked}`;
  }
  /** ADR-352 Phase 7 — somebody asked for the collection's rows and waits (an interval's quiet read is not that). */
  private asking(collectionId: string): boolean {
    return (
      this.loadControllers.has(collectionId) &&
      /^(loading|filtering|sorting)$/.test(
        this.loadingStates.get(collectionId) ?? "",
      )
    );
  }
  /** The rows are no answer: the load · the whole read failed, and none came since. */
  private unread(collectionId: string): boolean {
    return (
      this.failedLoads.has(collectionId) ||
      this.viewFailures.has(collectionId) ||
      typeof this.chartRefusals.get(collectionId) === "string"
    );
  }
  /**
   * ADR-327 Decision 9 · 사용자 결정 2 — what a Chart's rows of `collectionId` are short of: refused
   * (`refuseCharts`), or an answer that cannot tell its end (no total · no pages declared — the
   * rows that came are drawn, marked). Undefined = the rows are the query's whole.
   */
  private chartRowsNotice(
    collectionId: string,
    split: CatalogViewList | undefined,
  ): CatalogChartNotice | undefined {
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    if (
      !collection ||
      collection.useMockData ||
      !this.endpointFilling(collection)
    )
      return undefined;
    if (split) {
      // (수리 검증 H3 · H5 · M2 — past the cap however it came; its pages still coming.)
      if ((split.count ?? 0) > VIEW_LOCAL_LOAD_CAP) return "refused";
      if (split.completing || split.loadingMore) return "loading";
      return split.cursor === undefined &&
        !this.answerComplete(
          collectionId,
          undefined,
          split.total,
          split.count ?? 0,
        )
        ? "incomplete"
        : undefined;
    }
    // (ADR-352 Phase 7 — nothing to show till the answer: the first load, or one after a failure. Not 「No data」.)
    if (this.unread(collectionId) && this.asking(collectionId))
      return "loading";
    if (
      this.loadControllers.has(collectionId) &&
      !this.mainLists.has(collectionId) &&
      !this.unread(collectionId) &&
      this.collectionItems(collectionId).length === 0
    )
      return "loading";
    const refusal = this.chartRefusals.get(collectionId);
    if (refusal !== undefined)
      return typeof refusal === "number" ? "refused" : "failed";
    // (수리 검증 2 — a refusal · failure the collection's other readers share is the Chart's too; a
    //  load that failed leaves rows that are not the query's answer.)
    if (this.viewRefusals.has(collectionId)) return "refused";
    if (this.unread(collectionId)) return "failed";
    const main = this.mainLists.get(collectionId);
    // (수리 검증 2 — rows that came some other way, past the cap: past it.)
    if (!main)
      return this.collectionItems(collectionId).length > VIEW_LOCAL_LOAD_CAP
        ? "refused"
        : undefined;
    const count = this.storeOf(collectionId).listLength(main);
    // (수리 검증 H3 — rows another list loaded in one answer: past the cap is past it.)
    if (count > VIEW_LOCAL_LOAD_CAP) return "refused";
    // (수리 검증 H5 — the next pages are coming: the rows so far are marked, not drawn as whole.)
    if (this.loadArguments.get(collectionId)?.cursor !== undefined)
      return "loading";
    return this.answerComplete(
      collectionId,
      undefined,
      this.loadTotals.get(collectionId),
      count,
    )
      ? undefined
      : "incomplete";
  }
  /** The drawn EventCalendar · Timeline nodes bound to the collection, with their records. */
  private *drawnScheduleOwners(collectionId: string) {
    const graph = this.graph;
    const root = this.currentRoot;
    if (!graph || !root) return;
    for (const nodeId of graph.bindingsOf(`data:collection:${collectionId}`)) {
      const name = this.ownerTypeName(nodeId);
      if (name !== "EventCalendar" && name !== "Timeline") continue;
      const records = root.recordsOfSource(nodeId);
      if (records.length) yield { nodeId, name, records };
    }
  }
  /** A drawn EventCalendar reads the collection — its period query module loads. */
  private calendarReads(collectionId: string): boolean {
    for (const { name } of this.drawnScheduleOwners(collectionId))
      if (name === "EventCalendar") return true;
    return false;
  }
  /**
   * ADR-323 Phase 2 수리 검증 — a drawn Timeline reads the collection: it shows every row (an `ol`
   * has no RAC load-more sentinel to ask for the next page), so every page is loaded here — up to
   * the local cap, past it refused with a notice (`loadAll`), never a quiet first page. An
   * EventCalendar does too, unless the collection's views split and each of its records sends its
   * period to the server.
   */
  private scheduleReadsWhole(collectionId: string): boolean {
    let split: boolean | undefined;
    for (const { nodeId, name, records } of this.drawnScheduleOwners(
      collectionId,
    )) {
      if (name === "EventCalendar") {
        split ??= this.splitViews(collectionId) !== undefined;
        const entry = split ? this.graph?.getEntry(nodeId as never) : undefined;
        const binding = entry?.kind === "node" && entry.binding;
        if (
          binding &&
          records.every(
            (id) =>
              this.calendarPeriod(id, binding, collectionId)?.request ===
              "send",
          )
        )
          continue;
      }
      return true;
    }
    return false;
  }
  /**
   * ADR-291 Decision 5 · 사용자 결정 3 — every page of a collection whose view runs here, up to
   * `VIEW_LOCAL_LOAD_CAP`; past the cap the view is refused: no rows, a notice — never a quiet
   * partial result.
   */
  private async loadAll(collectionId: string): Promise<void> {
    // (ADR-342 §4.7 — a hierarchy the endpoint answers by parent, read here: its levels one by
    //  one — not the plain pages, which are the top level only.)
    const treeLoad = this.treeLoadOf(collectionId);
    if (treeLoad) {
      await this.loadTreeWhole(collectionId, treeLoad);
      return;
    }
    // (ADR-327 사용자 결정 2 — only Charts need the whole: a refusal is theirs, not the collection's.)
    const chartsOnly = !this.wholeForOthers(collectionId);
    const refuseView = (count: number) =>
      chartsOnly
        ? this.refuseCharts(collectionId, count)
        : this.refuseView(collectionId, count);
    const failView = (
      _id: string,
      reason: "cursorUnsendable" | "noProgress" | "incomplete",
    ) =>
      chartsOnly
        ? this.refuseCharts(collectionId, reason)
        : this.failView(collectionId, reason);
    this.chartRefusals.delete(collectionId);
    const loadedCount = () => {
      const list = this.mainLists.get(collectionId);
      return list ? this.storeOf(collectionId).listLength(list) : 0;
    };
    const overCap = () =>
      Math.max(loadedCount(), this.loadTotals.get(collectionId) ?? 0);
    const visited = this.visitedCursors(collectionId);
    if (overCap() > VIEW_LOCAL_LOAD_CAP) {
      refuseView(overCap());
      return;
    }
    while (this.loadArguments.get(collectionId)?.cursor !== undefined) {
      const shown = loadedCount();
      const total = this.loadTotals.get(collectionId);
      // (ADR-327 수리 검증 M1 — the total is here: a numbered page format still names a next page
      //  after a full last one. Exactly the cap is within it.)
      if (total !== undefined && shown >= total) {
        const { cursor: _done, ...rest } =
          this.loadArguments.get(collectionId) ?? {};
        this.loadArguments.set(collectionId, rest);
        // (The readers last read the rows with a next page named — they read again, whole.)
        const errors =
          this.currentRoot?.refreshRows(
            new Set([`data:collection:${collectionId}`]),
          ) ?? [];
        if (errors.length) console.error("[CatalogPreview] rows:", ...errors);
        this.changed();
        break;
      }
      if (
        (total !== undefined && total > VIEW_LOCAL_LOAD_CAP) ||
        (shown >= VIEW_LOCAL_LOAD_CAP &&
          !catalogEndpointInfersNextPage(this.queryEndpoint(collectionId)))
      ) {
        refuseView(total ?? shown);
        return;
      }
      const before = this.loadArguments.get(collectionId)?.cursor;
      // (ADR-320 Decision 4 — h10: the rows a view here reads are known to be whole, or it shows
      //  none. A cursor the request has no place for — a `body` format's on a method that sends
      //  no body, no `{{ cursor }}` template, not an address to follow — never reaches the next
      //  page.)
      if (this.cursorUnsendable(collectionId, before)) {
        failView(collectionId, "cursorUnsendable");
        return;
      }
      // (A load in flight — `loadMore` does nothing then — or a request another replaced: stop;
      //  the load that runs finishes the whole · its own reload calls this again.)
      if (before !== undefined && visited.has(before)) {
        failView(collectionId, "noProgress");
        return;
      }
      try {
        if (!(await this.loadMorePage(collectionId))) return;
      } catch (error) {
        failView(collectionId, "incomplete");
        throw error;
      }
      // (A next page that gave the same cursor again, or no row the pages before did not: the
      //  load does not advance — the rows here are not known to be all of them.)
      if (overCap() > VIEW_LOCAL_LOAD_CAP) {
        refuseView(overCap());
        return;
      }
      const after = this.loadArguments.get(collectionId)?.cursor;
      // (A cursor gone through since the first page — this load's or a 「더 보기」 before it.)
      if (
        after === before ||
        (after !== undefined && (visited.has(after) || loadedCount() === shown))
      ) {
        failView(collectionId, "noProgress");
        return;
      }
    }
    if (loadedCount() < (this.loadTotals.get(collectionId) ?? 0))
      failView(collectionId, "incomplete");
  }
  /** ADR-342 §4.1 — the reserved parent-parameter value that asks the top level, if the endpoint uses one. */
  private treeReservedTop(collectionId: string): string | undefined {
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    return collection
      ? reservedTopOf(this.endpointFilling(collection)?.querySerialization)
      : undefined;
  }
  /** Whether a Table's tree now runs here over levels nobody read or is reading (a failure stands). */
  private treeUnread(collectionId: string): boolean {
    return (
      this.mainLists.has(collectionId) &&
      this.loadedTreeFields.get(collectionId) !== TREE_WHOLE_ROWS &&
      !this.loadControllers.has(collectionId) &&
      !(this.loadingStates.get(collectionId) ?? "idle").startsWith("loading") &&
      !this.viewFailures.has(collectionId) &&
      !this.viewRefusals.has(collectionId) &&
      !!this.treeLoadOf(collectionId) &&
      this.loadsWhole(collectionId)
    );
  }
  /** ADR-342 §4.7 — what the Tables of a collection need of its hierarchy's levels (first found). */
  private treeLoadOf(collectionId: string) {
    for (const { recordId } of this.boundTableRecords(collectionId)) {
      const load = this.tables.tableTreeLoad(recordId);
      if (load) return load;
    }
    return undefined;
  }
  /**
   * ADR-342 §4.7 · HC1 — the whole hierarchy of an endpoint that answers a parent's children,
   * to run its tree here: with `wholeTree` one request (every level); else the top level, then each
   * parent that says it has children (all rows when it does not say), level by level, a few at a
   * time. The rows are the whole only when their number is the endpoint's own count of them
   * (`treeCountPath`) — a number short of it (a cycle · a branch not reached · a row key that
   * is twice) refuses the view, never a quiet part. Requests carry no condition · sort (the rows are
   * collected, the tree runs here).
   */
  private async loadTreeWhole(
    collectionId: string,
    load: NonNullable<ReturnType<CatalogPreviewSession["treeLoadOf"]>>,
  ): Promise<void> {
    if ("refuse" in load) {
      this.failView(collectionId, load.refuse);
      return;
    }
    const endpoint = this.queryEndpoint(collectionId);
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    const dataKey = this.dataKeyOf(collectionId);
    // (A newer load of the collection — another search · variable · reload — started meanwhile:
    //  this walk's answer is not the rows' any more, as `loadPage`'s `latest()`.)
    const sequence = this.loadSequence.get(collectionId) ?? 0;
    const latest = () =>
      (this.loadSequence.get(collectionId) ?? 0) === sequence;
    this.setLoadingState(collectionId, "loadingMore");
    const read = await readTreeWhole({
      endpoint,
      load,
      schema: collection?.schema,
      keyField: this.keyFieldKeyOf(collectionId),
      keyOf: dataKey,
      signal: new AbortController().signal,
      resolve: (cursor, parentKey) =>
        this.endpointTemplateFor(collectionId, cursor, { parentKey }),
      rowsOf: (items) => {
        const intake = intakeQueryItems(items, collection);
        return (Array.isArray(intake) ? intake : [intake]).filter(
          (item): item is Record<string, unknown> =>
            !!item && typeof item === "object",
        );
      },
      latest,
    });
    // (A newer load owns the collection now: its own answer shows — nothing of this walk does.)
    if (!latest()) return;
    if ("failed" in read) {
      this.failView(collectionId, read.failed);
      return;
    }
    if (read.rows.length > VIEW_LOCAL_LOAD_CAP) {
      this.refuseView(collectionId, read.rows.length);
      return;
    }
    const { cursor: _done, ...rest } =
      this.loadArguments.get(collectionId) ?? {};
    this.loadArguments.set(collectionId, rest);
    this.viewFailures.delete(collectionId);
    this.viewRefusals.delete(collectionId);
    this.showLoaded(collectionId, {
      items: read.rows,
      at: (this.requestSeq += 1),
      requestKey: `tree\u0000${endpoint.id}`,
    });
    // (The rows are every level of a hierarchy, not one's top level: a hierarchy a server answers by
    //  parent that shows later does not take them for its top — `loadRoutedOne`'s `switched`.)
    this.loadedTreeFields.set(collectionId, TREE_WHOLE_ROWS);
    // (ADR-351 Decision 7 — 「every level at once」 with no count and no end of pages: its rows show,
    //  but they are not known to be every row.)
    if (read.complete) this.unprovenTrees.delete(collectionId);
    else this.unprovenTrees.add(collectionId);
    this.failedLoads.delete(collectionId);
    this.setLoadingState(collectionId, "idle");
    this.changed();
  }
  /**
   * ADR-320 Decision 4 — whether a next page's cursor has no way into the request: its address
   * reads no `{{ cursor }}`, the cursor is not an address to follow, and the parts a view · a page
   * format add carry nothing of it (the same as the first page's — a view-less load sends the
   * endpoint as authored; a `body` format's page on a method that sends no body).
   */
  private cursorUnsendable(
    collectionId: string,
    cursor: string | undefined,
  ): boolean {
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    const endpoint = collection ? this.endpointFilling(collection) : undefined;
    if (!endpoint || cursor === undefined) return false;
    return !cursorHasPlace(endpoint, cursor, (at) =>
      this.viewRequest(collectionId, { cursor: at }),
    );
  }
  /**
   * 「더 보기」 that would ask the same page again (2026-12-14 — the request storm): the cursor has
   * no place in the request, or the server named a cursor this list already went through. The list
   * stops there — its cursor stays (the rows are not known to be whole) — and says so once.
   */
  private pagingStopped(
    collectionId: string,
    reason: "unsendable" | "repeated",
    warn: boolean,
  ): false {
    if (warn)
      console.warn(
        `[CatalogPreview] ${collectionId}: 「Load more」 stops — ${
          reason === "unsendable"
            ? "the next page's cursor has no place in the request (no {{ cursor }} in the endpoint's address, the cursor is not an address, and no query format carries the page)"
            : "the server named a cursor this list already asked with (it goes round)"
        }.`,
      );
    return false;
  }
  /** The collections 「더 보기」 stopped on (`pagingStopped`) — warned once until a first page. */
  private readonly pagingStops = new Set<string>();
  /** A collection's first stop of 「더 보기」 since its first page (the one to warn of). */
  private firstPagingStop(collectionId: string): boolean {
    if (this.pagingStops.has(collectionId)) return false;
    this.pagingStops.add(collectionId);
    return true;
  }
  /**
   * ADR-320 Decision 4 — a view that runs here whose rows are not known to be whole: no rows and
   * the collection's load in error (the bound components show their empty state), as a view past
   * the row cap (`refuseView`) — never the rows of the pages that did come.
   */
  private failView(collectionId: string, reason: CatalogViewFailure): void {
    const { cursor: _dropped, ...rest } =
      this.loadArguments.get(collectionId) ?? {};
    this.loadArguments.set(collectionId, rest);
    this.viewFailures.set(collectionId, reason);
    console.warn(
      `[CatalogPreview] ${collectionId}: the view runs here and needs every row — ${
        reason === "cursorUnsendable"
          ? "the next page's cursor has no place in the request (no {{ cursor }}, not an address, no format that carries the page — or a body format on a method that sends no body)"
          : reason === "noProgress"
            ? "the next page did not advance (the same cursor · the same rows again)"
            : reason === "treeRequestCap"
              ? `the hierarchy takes more than ${TREE_LOCAL_LOAD_REQUEST_CAP} requests to read`
              : reason === "treeMismatch"
                ? "the rows the hierarchy's requests gave are not the row count the endpoint says (treeCountPath)"
                : reason === "treeUncounted"
                  ? "the endpoint says no row count of the whole hierarchy (treeCountPath), so a part could not be told from the whole"
                  : reason === "treeTopCollision"
                    ? "a row's key is the reserved value that asks the top level (childTopValue) — declare childTopParam instead"
                    : reason === "treeTemplateUndeclared"
                      ? "a {{ parentKey }} endpoint answers the top level only — declare childTemplateField"
                      : reason === "treeHierarchyUnmapped"
                        ? "the endpoint's hierarchies cannot be told apart at the top level (childTopParam · childTopValue)"
                        : "the endpoint did not deliver every row"
      }; it shows nothing.`,
    );
    this.showLoaded(collectionId, {
      items: [],
      at: (this.requestSeq += 1),
      requestKey: "refused",
    });
    this.setLoadingState(collectionId, "error");
  }
  /** ADR-320 — collections whose view could not read every row, with why (`failView`). */
  readonly viewFailures = new Map<string, CatalogViewFailure>();
  /** The rows a refused view would show: none (the bound components show their empty state). */
  private refuseView(collectionId: string, count: number): void {
    const { cursor: _dropped, ...rest } =
      this.loadArguments.get(collectionId) ?? {};
    this.loadArguments.set(collectionId, rest);
    this.viewRefusals.set(collectionId, count);
    console.warn(
      `[CatalogPreview] ${collectionId}: the view runs here and needs every row — ${count} rows is past the ${VIEW_LOCAL_LOAD_CAP} cap; it shows nothing.`,
    );
    this.showLoaded(collectionId, {
      items: [],
      at: (this.requestSeq += 1),
      requestKey: "refused",
    });
    this.setLoadingState(collectionId, "error");
  }
  /** ADR-291 — collections whose view was refused for the row cap, with the count that was too many. */
  readonly viewRefusals = new Map<string, number>();
  /**
   * ADR-327 종료 판독 — the cursors a collection's own list asked with since its first page (a
   * whole read's and 「더 보기」's alike): a page naming one of them again is the server going round —
   * its rows may be some already here, so a count reaching the total proves nothing.
   */
  private readonly cursorsVisited = new Map<string, Set<string>>();
  private visitedCursors(collectionId: string): Set<string> {
    let visited = this.cursorsVisited.get(collectionId);
    if (!visited) this.cursorsVisited.set(collectionId, (visited = new Set()));
    return visited;
  }
  /**
   * ADR-325 Decision 5 — show a collection's loaded page: its rows go into the store (a later
   * request's values win) and its list — a first page starts the list over, a next page joins it.
   * The changes stay over whatever comes; the list stands for the Builder's API rows.
   */
  private showLoaded(
    collectionId: string,
    page: Pick<
      CatalogLoadedPage,
      | "items"
      | "at"
      | "requestKey"
      | "cursor"
      | "total"
      | "viewless"
      | "narrowed"
    >,
    join = false,
  ): void {
    const store = this.storeOf(collectionId);
    const dataKey = this.dataKeyOf(collectionId);
    store.accept(page.requestKey, page.items, {
      at: page.at,
      keyOf: (row) => {
        const key = dataKey(row);
        return key === undefined ? undefined : String(key);
      },
      keyless: "answer",
      ...(page.cursor !== undefined ? { cursor: page.cursor } : {}),
      ...(page.total !== undefined ? { total: page.total } : {}),
    });
    const held = this.mainLists.get(collectionId);
    if (!join) {
      // (A first page: the cursors gone through start over.)
      this.cursorsVisited.delete(collectionId);
      this.pagingStops.delete(collectionId);
      if (page.viewless) this.viewlessLoads.add(collectionId);
      else this.viewlessLoads.delete(collectionId);
      if (page.narrowed) this.narrowedLoads.add(collectionId);
      else this.narrowedLoads.delete(collectionId);
      // (ADR-322 Phase 6 — the first level again: the levels opened before are asked again.)
      this.levelLoads.delete(collectionId);
      this.levelConflicts.delete(collectionId);
    }
    if (join && held) store.appendPage(held, page.requestKey);
    else {
      const listKey: ListKey = `main\u0000${page.requestKey}`;
      if (held && held !== listKey) this.dropStoreList(collectionId, held);
      store.startList(listKey, page.requestKey);
      this.mainLists.set(collectionId, listKey);
    }
    const errors =
      this.currentRoot?.refreshRows(
        new Set([`data:collection:${collectionId}`]),
      ) ?? [];
    if (errors.length) console.error("[CatalogPreview] reload:", ...errors);
    this.changed();
  }
  /** The Builder's API rows show again: the collection's own load goes (its list and rows). */
  private dropMainList(collectionId: string): void {
    const held = this.mainLists.get(collectionId);
    if (!held) return;
    this.mainLists.delete(collectionId);
    this.viewlessLoads.delete(collectionId);
    this.narrowedLoads.delete(collectionId);
    this.dropStoreList(collectionId, held);
  }
  /**
   * A collection's list goes from its store, with the rows it showed remembered (`shownCache` — a
   * list asked again under the same key is read anew: ADR-325 round 3 h9).
   */
  private dropStoreList(collectionId: string, listKey: ListKey): void {
    this.stores.get(collectionId)?.dropList(listKey);
    const prefix = `${collectionId}\u0000${listKey}\u0000`;
    for (const key of [...this.shownCache.keys()])
      if (key.startsWith(prefix)) this.shownCache.delete(key);
  }
  /** `useAsyncList.reload()` — the first page again (the cursor starts over). */
  async reload(
    collectionId: string,
    state: CatalogLoadingState = "loading",
    /** Another path · variable · document gave another request (`loadRouted`) — nobody asked again. */
    routed = false,
  ): Promise<void> {
    const page = await this.loadPage(collectionId, state);
    if (!page) return;
    this.viewRefusals.delete(collectionId);
    this.viewFailures.delete(collectionId);
    this.chartRefusals.delete(collectionId);
    // (A first page again — its lists show from the top, one window; paged lists at page 1.)
    const prefix = displayWindowKey(collectionId, "");
    for (const key of [...this.displayWindows.keys()])
      if (key.startsWith(prefix)) this.displayWindows.delete(key);
    this.resetPages(collectionId);
    // A fresh first page owns a new hierarchy, even if the query text is unchanged.
    for (const [node, tree] of this.childAnswers)
      if (tree.collectionId === collectionId) this.dropChildAnswers(node);
    this.showLoaded(collectionId, page);
    // (ADR-325 — the whole rows may be here now: the views of other conditions run on them; if
    //  not, each view asks again — a reload is of every list.)
    this.syncViewLists(collectionId, true, state === "idle");
    // (ADR-338 — the references' rows too; another search · sort is no other answer for them, and
    //  another request of theirs is `loadRouted`'s to ask.)
    this.syncReferenceList(
      collectionId,
      !routed && state !== "filtering" && state !== "sorting",
    );
    // (ADR-315 Phase 5 증분 5g — the Tables' pinned rows · open groups · totals: another query is
    //  their requests too.)
    this.syncServedRows(collectionId);
    if (page.selectedKeys !== undefined)
      this.selectLoaded(collectionId, page.selectedKeys, false);
    // (ADR-291 — a view that runs here needs the whole data before it is right. ADR-315 Phase 5
    //  증분 5g — so does a Table that reads every row.)
    if (this.loadsWhole(collectionId)) await this.loadAll(collectionId);
  }
  /**
   * The keys a load returned (`useAsyncList` load `selectedKeys` — `responseMapping.selectedKeysPath`)
   * go to the components showing the collection: a load's replace their selection, a `loadMore`'s
   * join it (the reference's reducer). The rule runtime writes them (`onLoadedSelection`).
   */
  private selectLoaded(
    collectionId: string,
    keys: readonly string[] | "all",
    join: boolean,
  ): void {
    for (const listener of this.loadedSelectionListeners)
      listener(collectionId, keys, join);
  }
  private readonly loadedSelectionListeners = new Set<
    (
      collectionId: string,
      keys: readonly string[] | "all",
      join: boolean,
    ) => void
  >();
  /** Listens for the keys a load returned (the rule runtime selects them — `selectLoaded`). */
  onLoadedSelection(
    listener: (
      collectionId: string,
      keys: readonly string[] | "all",
      join: boolean,
    ) => void,
  ): () => void {
    this.loadedSelectionListeners.add(listener);
    return () => this.loadedSelectionListeners.delete(listener);
  }
  /**
   * `useAsyncList.loadMore()` — the next page after the items shown (the rules' edits kept); no
   * cursor (the last page, or no `cursorPath`) = nothing to load.
   */
  async loadMore(collectionId: string): Promise<void> {
    // (2026-12-14 — never the same page again: a cursor the request cannot carry asks the first
    //  page, and one already gone through asks a page already here. `loadAll` keeps its own checks
    //  — it records why the rows are not whole.)
    const cursor = this.loadArguments.get(collectionId)?.cursor;
    if (cursor !== undefined) {
      const reason = this.cursorUnsendable(collectionId, cursor)
        ? "unsendable"
        : this.visitedCursors(collectionId).has(cursor)
          ? "repeated"
          : undefined;
      if (reason)
        return void this.pagingStopped(
          collectionId,
          reason,
          this.firstPagingStop(collectionId),
        );
    }
    await this.loadMorePage(collectionId);
  }
  /** `loadMore` — whether a page came (none: no next page, a load in flight, a request replaced). */
  private async loadMorePage(collectionId: string): Promise<boolean> {
    const cursor = this.loadArguments.get(collectionId)?.cursor;
    // (A load in flight first — the reference's `loadMore` while loading does nothing.)
    const state = this.loadingStates.get(collectionId);
    if (
      cursor === undefined ||
      (state && state !== "idle" && state !== "error")
    )
      return false;
    const page = await this.loadPage(collectionId, "loadingMore", cursor);
    if (!page) return false;
    // (ADR-327 수리 검증 H4 — a page came after a Chart's whole read stopped on a failed page: the
    //  failure is over (before the rows show — 수리 검증 2: the last page has no later refresh); the
    //  rest of the pages are asked for again — a refusal by count stays.)
    // (종료 판독 — only a page that did not come is fixed by its coming: a server going round
    //  (`noProgress`) gives the same rows again — their count reaching the total proves nothing —
    //  and a cursor with no place in the request stays without one.)
    //  The page must go on, too: one that names a cursor already gone through is the server going
    //  round — the refusal becomes that.)
    // (Any cursor gone through since the first page, not only the one asked with — 종료 판독.)
    const visited = this.visitedCursors(collectionId);
    visited.add(cursor);
    const failed = this.chartRefusals.get(collectionId) === "incomplete";
    const resumed =
      failed && (page.cursor === undefined || !visited.has(page.cursor));
    if (resumed) this.chartRefusals.delete(collectionId);
    else if (failed) this.chartRefusals.set(collectionId, "noProgress");
    this.showLoaded(collectionId, page, true);
    if (
      resumed &&
      this.loadArguments.get(collectionId)?.cursor !== undefined &&
      this.loadsWhole(collectionId)
    )
      void this.loadAll(collectionId).catch(() => undefined);
    // (ADR-315 Phase 5 증분 5g — a server's next group rows: the open ones' rows.)
    void this.syncGroupRows(collectionId);
    if (page.selectedKeys !== undefined)
      this.selectLoaded(collectionId, page.selectedKeys, true);
    return true;
  }
  /**
   * ADR-310 Decision 10 「더 보기」 — a bound list's end was seen: rows already loaded past its
   * window (`moreLoaded`) show; else the next page loads first (a collection that pages — none
   * otherwise). Then the list's window grows by one window.
   */
  async showMore(
    collectionId: string,
    ownerId: string,
    moreLoaded: boolean,
  ): Promise<void> {
    // (ADR-325 Decision 6 — a list a view of its own answers: that view's next page.)
    const viewKey = this.ownerViews.get(
      displayWindowKey(collectionId, ownerId),
    );
    const view = viewKey
      ? this.viewLists.get(dataCollectionIdOf(collectionId))?.get(viewKey)
      : undefined;
    if (!moreLoaded && view) {
      if (!(await this.loadMoreView(dataCollectionIdOf(collectionId), view)))
        return;
    } else if (!moreLoaded) {
      // (No next page — the last one came, or none pages: nothing to show; the window stays.)
      const id = dataCollectionIdOf(collectionId);
      if (!this.pages(id) || this.loadArguments.get(id)?.cursor === undefined)
        return;
      // (A page in flight, or one that brought nothing: the window stays — growing it re-draws
      //  the sentinel, which would ask again at once.)
      const before = this.collectionItems(id).length;
      await this.loadMore(id);
      if (this.collectionItems(id).length === before) return;
    }
    const key = displayWindowKey(collectionId, ownerId);
    this.displayWindows.set(
      key,
      (this.displayWindows.get(key) ?? COLLECTION_ROW_PROJECTION_WINDOW_LIMIT) +
        COLLECTION_ROW_PROJECTION_WINDOW_LIMIT,
    );
    const errors =
      this.currentRoot?.refreshRows(
        new Set([`data:collection:${dataCollectionIdOf(collectionId)}`]),
      ) ?? [];
    if (errors.length) console.error("[CatalogPreview] show more:", ...errors);
    this.changed();
  }
  /**
   * ADR-310 Decision 11 — a collection's load (`useAsyncList.loadingState`): a run over its data
   * shows its own load-more spinner while it loads more.
   */
  loadingStateOf(collectionId: string): string {
    return this.loadingStates.get(dataCollectionIdOf(collectionId)) ?? "idle";
  }
  /**
   * ADR-325 Decision 6 — a view list's next page (its cursor, the view in the endpoint's format):
   * its rows join the view's list. Returns whether rows came (none — the last page, a load in
   * flight, or a request replaced meanwhile).
   */
  private async loadMoreView(
    collectionId: string,
    entry: CatalogViewList,
  ): Promise<boolean> {
    const cursor = entry.cursor;
    if (cursor === undefined || !entry.listKey || entry.loadingMore)
      return false;
    const read = this.bindingViews(collectionId);
    const view = read?.views.get(entry.key);
    if (!read || !view) return false;
    // (2026-12-14 — as `loadMore`: never the same page again.)
    const extraOf = (at?: string) => {
      const { params, body } = this.serializedView(
        collectionId,
        read,
        view,
        at === undefined ? undefined : { cursor: at },
      );
      return { query: params, ...(body ? { body } : {}) };
    };
    const stop = !cursorHasPlace(read.endpoint, cursor, extraOf)
      ? "unsendable"
      : entry.visited?.has(cursor)
        ? "repeated"
        : undefined;
    if (stop) {
      const warn = !entry.stopped;
      entry.stopped = true;
      return this.pagingStopped(collectionId, stop, warn);
    }
    const serialized = this.serializedView(collectionId, read, view, {
      cursor,
    });
    const extra =
      serialized.params.length || serialized.body
        ? {
            query: serialized.params,
            ...(serialized.body ? { body: serialized.body } : {}),
          }
        : undefined;
    const resolve = this.endpointTemplateFor(collectionId, cursor);
    const requestKey = endpointRequestKey(
      read.endpoint,
      resolve,
      cursor,
      extra,
    );
    if (!requestKey) {
      // (ADR-356 §6.3 — a next page outside the API server is not asked for, and said once.)
      if (/^(https?:)?\//.test(cursor) && !entry.stopped) {
        entry.stopped = true;
        console.error(
          `[data] ${collectionId}: 다음 페이지 주소가 API 서버 밖입니다`,
        );
      }
      return false;
    }
    entry.loadingMore = true;
    const at = this.startRequest();
    try {
      const page = await this.viewRequests(() =>
        loadCollectionEndpoint(
          read.endpoint,
          entry.controller.signal,
          resolve,
          cursor,
          extra,
        ),
      );
      if (this.viewLists.get(collectionId)?.get(entry.key) !== entry)
        return false;
      (entry.visited ??= new Set()).add(cursor);
      const intake = intakeQueryItems(page.items, read.collection);
      const items = (Array.isArray(intake) ? intake : [intake]).filter(
        (item): item is Record<string, unknown> =>
          !!item && typeof item === "object",
      );
      const store = this.storeOf(collectionId);
      const dataKey = this.dataKeyOf(collectionId);
      store.accept(requestKey, items, {
        at,
        keyOf: (row) => {
          const own = dataKey(row);
          return own === undefined ? undefined : String(own);
        },
        keyless: "answer",
      });
      store.appendPage(entry.listKey, requestKey);
      entry.cursor = page.cursor === cursor ? undefined : page.cursor;
      if (page.total !== undefined) entry.total = page.total;
      entry.count = (entry.count ?? 0) + items.length;
      // (ADR-315 Phase 5 증분 5g — a Table's next group rows: the open ones' rows, as `loadMore`.)
      if (entry.query.queries.at(-1)?.groupBy)
        void this.syncGroupRows(collectionId);
      // (ADR-327 수리 검증 2 — a Chart's view list whose whole read failed on a page that came now:
      //  the failure is over — the list is read whole again (its rows stay meanwhile, the Chart
      //  says 「loading」). A refusal by count stays.)
      if (entry.chartRefused === "failed") {
        delete entry.chartRefused;
        entry.whole = false;
        queueMicrotask(() => this.syncViewLists(collectionId));
      }
      return items.length > 0;
    } catch (error) {
      if (!entry.controller.signal.aborted)
        console.warn(
          `[CatalogPreview] ${collectionId} 의 보기 다음 페이지를 읽지 못했다:`,
          error,
        );
      return false;
    } finally {
      entry.loadingMore = false;
      this.endRequest(at);
    }
  }
  /** ADR-310 「더 보기」 — whether a bound list holds loaded rows past its display window. */
  moreLoaded(collectionId: string, ownerId: string): boolean {
    return this.windowsCut.has(displayWindowKey(collectionId, ownerId));
  }
  /** `useAsyncList.setFilterText(text)` — loads again with the text (S2 `filtering`). */
  async setFilterText(collectionId: string, filterText: string): Promise<void> {
    this.loadArguments.set(collectionId, {
      ...this.loadArguments.get(collectionId),
      filterText,
    });
    await this.reload(collectionId, "filtering");
  }
  /**
   * Whether a collection pages (`useAsyncList.loadMore` has a next page to ask for): its query
   * endpoint gives a cursor (`responseMapping.cursorPath`) or reads `{{ cursor }}`.
   */
  pages(collectionId: string): boolean {
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    const endpoint =
      collection && !collection.useMockData
        ? this.endpointFilling(collection)
        : undefined;
    // (ADR-327 수리 검증 2 — a numbered page format pages too: its page size is the declaration.)
    const format = endpoint?.querySerialization;
    return (
      !!endpoint &&
      (!!endpoint.responseMapping?.cursorPath ||
        endpointReadsTemplate(endpoint, "cursor") ||
        (format?.kind === "suffix" && format.pageSize !== undefined))
    );
  }
  /**
   * The collection a record's text filters on the server (`inputValue={list.filterText}`): a
   * ComboBox's own binding, an Autocomplete's list's — when its query endpoint reads
   * `{{ filterText }}`; else undefined (the list filters itself).
   */
  serverFilterOf(recordId: string): string | undefined {
    const root = this.currentRoot;
    const graph = this.graph;
    if (!root || !graph) return undefined;
    const visit = (id: string, depth: number): string | undefined => {
      const record = root.domInputs.get(id);
      if (!record) return undefined;
      const source = graph.getEntry(record.sourceId as never);
      const binding = source?.kind === "node" ? source.binding : undefined;
      if (binding) {
        const collectionId = dataCollectionIdOf(binding.collectionId);
        const collection = this.collections.find(
          (item) => item.id === collectionId,
        );
        const endpoint =
          collection && !collection.useMockData
            ? this.endpointFilling(collection)
            : undefined;
        return endpoint && endpointReadsTemplate(endpoint, "filterText")
          ? collectionId
          : undefined;
      }
      if (depth === 0) return undefined;
      for (const child of record.children) {
        const found = visit(child, depth - 1);
        if (found) return found;
      }
      return undefined;
    };
    return visit(recordId, 3);
  }
  /** ADR-326 §4.7 (4) — a collection whose levels load one by one (`cascaderLoadsLevels`). */
  private loadsLevels(collectionId: string): boolean {
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    return cascaderLoadsLevels(
      collection,
      collection && this.endpointFilling(collection),
    );
  }
  private cascaderLevelEndpoint(collection: CollectionDataSource | undefined) {
    const endpoint =
      collection && !collection.useMockData
        ? this.endpointFilling(collection)
        : undefined;
    return endpoint && endpointReadsTemplate(endpoint, "parentKey")
      ? endpoint
      : undefined;
  }
  /**
   * ADR-322 Phase 6 (사용자 결정 4 · breakdown §4.3) — a Cascader record's levels loaded one by one:
   * its binding's collection is filled by a query endpoint reading `{{ parentKey }}` that declares
   * keys unique across the hierarchy (`responseMapping.keysUnique`). Without the declaration the
   * levels are not asked one by one (the first answer is all there is) — said once.
   */
  cascaderLevels(recordId: string): CatalogCascaderLevels | undefined {
    const root = this.currentRoot;
    const graph = this.graph;
    const record = root?.domInputs.get(recordId);
    const source = record && graph?.getEntry(record.sourceId as never);
    const binding = source?.kind === "node" ? source.binding : undefined;
    if (!binding) return undefined;
    const collectionId = dataCollectionIdOf(binding.collectionId);
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    const endpoint = this.cascaderLevelEndpoint(collection);
    if (!endpoint) return undefined;
    if (endpoint.responseMapping?.keysUnique !== true) {
      if (!this.levelWarned.has(collectionId)) {
        this.levelWarned.add(collectionId);
        console.warn(
          `[Cascader] ${collection?.name ?? collectionId} — 단계별로 불러오려면 endpoint 가 「key 가 계층 전체에서 유일」 을 선언해야 한다 (첫 응답만 쓴다)`,
        );
      }
      return undefined;
    }
    // (A field map names a field by its document id `data:field:<schema id>`.)
    const fieldKey = (ref: string | undefined) =>
      cascaderFieldKey(collection, ref);
    const hierarchy = cascaderLevelHierarchy(
      collection,
      endpoint,
      binding.fieldMap,
    );
    if (!hierarchy) {
      if (!this.levelWarned.has(collectionId)) {
        this.levelWarned.add(collectionId);
        console.warn(
          `[Cascader] ${collection?.name ?? collectionId} — 단계별로 불러오려면 연결이 계층을 고르고 endpoint 의 childTemplateField 가 그 부모 열이어야 한다 (첫 응답만 쓴다)`,
        );
      }
      return undefined;
    }
    const parentField = hierarchy.key;
    const flagField = hierarchy.childFlag?.key;
    const states = this.levelStatesOf(collectionId);
    const dataKey = this.dataKeyOf(collectionId);
    const held = this.mainLists.get(collectionId);
    // (The rows read: the collection's own list, else the Builder's API rows · the author's.)
    const rows: readonly unknown[] = held
      ? this.shownRows(collectionId, held)
      : (!collection!.useMockData && collection!.runtimeData) ||
        collection!.mockData ||
        [];
    // (ADR-326 §4.7 (4) — the Builder's row read asks the same with no level loaded.)
    const branchKeys = cascaderBranchKeys(rows, dataKey, flagField, (key) =>
      states.get(key),
    );
    const broken = this.levelConflicts.get(collectionId);
    const conflicts = new Set<string>();
    const valueField = fieldKey(binding.fieldMap.value);
    if (broken?.size)
      for (const [index, row] of (
        rows as readonly Record<string, unknown>[]
      ).entries()) {
        const key = dataKey(row);
        if (key !== undefined && broken.has(String(key)))
          conflicts.add(
            valueField ? itemKey(row, index, valueField) : String(key),
          );
      }
    return {
      branchKeys,
      stateOf: (parentKey) => states.get(parentKey),
      load: (parentKey) =>
        void this.loadLevel(
          collectionId,
          parentKey,
          parentField,
          hierarchy.parentFromRequest,
        ),
      conflicts,
      correctSelection: correctCascaderSelection,
      subscribe: (listener) => {
        let listeners = this.levelListeners.get(collectionId);
        if (!listeners)
          this.levelListeners.set(collectionId, (listeners = new Set()));
        listeners.add(listener);
        return () => listeners!.delete(listener);
      },
      version: () => this.levelVersion,
    };
  }
  private levelStatesOf(
    collectionId: string,
  ): Map<string, CatalogCascaderLevelState> {
    let states = this.levelLoads.get(collectionId);
    if (!states) this.levelLoads.set(collectionId, (states = new Map()));
    return states;
  }
  /**
   * One level's items (`{{ parentKey }}`), joined to the collection's list under their parent. A
   * key the store already holds under another parent breaks the declaration: the row is kept under
   * its own store key (both items stand — and cannot be picked, Decision 4) and reported.
   */
  private async loadLevel(
    collectionId: string,
    parentKey: string,
    parentField: string,
    /** ADR-351 §4.7 — the server sends no parent: the rows take the one asked for. */
    fillParent: boolean,
  ): Promise<void> {
    const states = this.levelStatesOf(collectionId);
    const state = states.get(parentKey);
    if (state === "loading" || state === "loaded") return;
    states.set(parentKey, "loading");
    this.levelChanged(collectionId);
    const at = this.startRequest();
    try {
      const endpoint = this.queryEndpoint(collectionId);
      const resolve = this.endpointTemplateFor(collectionId, undefined, {
        parentKey,
      });
      const page = await loadCollectionEndpoint(
        endpoint,
        new AbortController().signal,
        resolve,
      );
      const intake = intakeQueryItems(
        page.items,
        this.collections.find((item) => item.id === collectionId),
      );
      const answered = (Array.isArray(intake) ? intake : [intake]).filter(
        (item): item is Record<string, unknown> =>
          !!item && typeof item === "object",
      );
      const items = fillParent
        ? withAskedParent(answered, parentField, parentKey)
        : answered;
      const store = this.storeOf(collectionId);
      const dataKey = this.dataKeyOf(collectionId);
      const broken: string[] = [];
      const requestKey: RequestKey = `level\u0000${parentKey}`;
      let held = this.mainLists.get(collectionId);
      if (!held) {
        // (No load of its own yet — the first level came as the Builder's API rows (or the
        //  author's): the list starts with them, the levels join it.)
        const source = this.collections.find(
          (item) => item.id === collectionId,
        );
        const api = !!source && !source.useMockData && !!source.runtimeData;
        const first = this.sourceList(
          collectionId,
          api,
          (api ? source!.runtimeData : source?.mockData) ?? [],
        );
        held = `main\u0000levels` as ListKey;
        store.startList(held, first);
        this.mainLists.set(collectionId, held);
      }

      store.accept(requestKey, items, {
        at,
        keyOf: (row) => {
          const own = dataKey(row);
          if (own === undefined) return undefined;
          const key = String(own);
          const known = store.knownRow(key);
          if (known && String(known[parentField] ?? "") !== parentKey) {
            broken.push(key);
            return `${key}\u0000${parentKey}`;
          }
          return key;
        },
        keyless: "answer",
      });
      store.appendPage(held, requestKey);
      if (broken.length) {
        let conflicts = this.levelConflicts.get(collectionId);
        if (!conflicts)
          this.levelConflicts.set(collectionId, (conflicts = new Set()));
        for (const key of broken) conflicts.add(key);
        console.warn(
          `[Cascader] 서버 계약 위반 — key 가 계층 전체에서 유일하다고 선언한 endpoint 가 이미 받은 key 를 다른 단계에서 보냈다: ${broken.join(", ")} (그 항목들은 고를 수 없다)`,
        );
      }
      states.set(parentKey, "loaded");
    } catch (error) {
      states.set(parentKey, "error");
      console.warn(
        `[CatalogPreview] ${collectionId} 의 「${parentKey}」 단계를 읽지 못했다:`,
        error,
      );
    } finally {
      this.endRequest(at);
      this.levelChanged(collectionId);
    }
  }
  private levelChanged(collectionId: string): void {
    this.levelVersion += 1;
    const errors =
      this.currentRoot?.refreshRows(
        new Set([`data:collection:${collectionId}`]),
      ) ?? [];
    if (errors.length) console.error("[CatalogPreview] levels:", ...errors);
    for (const listener of this.levelListeners.get(collectionId) ?? [])
      listener();
    this.changed();
  }
  /** `useAsyncList.sort(sortDescriptor)` with a server sort — loads again (S2 `sorting`). */
  async sortCollection(
    collectionId: string,
    sortDescriptor: CatalogTableSort | undefined,
  ): Promise<void> {
    const { sortDescriptor: _previous, ...rest } =
      this.loadArguments.get(collectionId) ?? {};
    this.loadArguments.set(
      collectionId,
      sortDescriptor ? { ...rest, sortDescriptor } : rest,
    );
    await this.reload(collectionId, "sorting");
  }

  private setLoadingState(
    collectionId: string,
    state: CatalogLoadingState,
  ): void {
    this.loadingStates.set(collectionId, state);
    if (state === "error") this.failedLoads.add(collectionId);
    const errors =
      this.currentRoot?.refreshRows(
        new Set([`data:collection:${collectionId}`]),
      ) ?? [];
    if (errors.length) console.error("[CatalogPreview] loading:", ...errors);
    this.changed();
  }
  /**
   * ADR-284 Decision 3 — what a bound node's view shows: matched · loaded rows, the server's total
   * when it gave one, whether the rows are all of the data. Undefined = no view (or no rows yet).
   */
  viewResult(nodeId: string): CatalogViewResultMeta | undefined {
    const graph = this.graph;
    const entry = graph?.getEntry(nodeId as never);
    const binding = entry?.kind === "node" ? entry.binding : undefined;
    if (!graph || !binding) return undefined;
    const query = catalogBindingQuery(
      graph,
      binding,
      nodeId,
      this.stateSource(),
    );
    return query
      ? this.boundRows({ ...binding, query }, "items")?.view
      : undefined;
  }
  /** The bound rows with their collection's load (idle unless a load runs — the Preview's). */
  private boundRows(
    authored: Parameters<typeof catalogBoundRows>[0],
    kind: Parameters<typeof catalogBoundRows>[2],
    ownerId?: string,
    /** A bound Table's state — its rows are filtered · ordered before the window · the page cuts them. */
    slices?: CatalogRowSlices,
    recordId?: string,
  ) {
    // (ADR-342 Decision 8 — a Table listing several hierarchies reads the one it shows now: its
    //  parent · child-flag fields stand in the binding's.)
    // (Until the viewer chooses, the authored one is what the resolver passed: the records the
    //  tables read are not here at the first build, and hold the old value while an edit resolves.)
    const schema = this.collections.find(
      (item) => item.id === dataCollectionIdOf(authored.collectionId),
    )?.schema;
    const authoredBy =
      slices &&
      ownerId !== undefined &&
      this.tables.nodeChosenTree(ownerId) === undefined
        ? activeHierarchy(schema, authored.fieldMap, slices.treeBy)
        : undefined;
    const hierarchy = authoredBy
      ? boundHierarchy(schema, authored.fieldMap)?.key === authoredBy.key
        ? authored.fieldMap
        : { ...authored.fieldMap, parentId: `data:field:${authoredBy.fieldId}` }
      : ownerId !== undefined
        ? this.tables.nodeFieldMap(ownerId)
        : undefined;
    if (hierarchy && hierarchy !== authored.fieldMap)
      authored = {
        ...authored,
        fieldMap: hierarchy as typeof authored.fieldMap,
      };
    // (ADR-342 §4.3 — the resolver's slices do not know the hierarchy's parent field: a totals ·
    //  group request names an aggregate's scope by it.)
    // (ADR-351 Decision 5 — the hierarchy shown now, over the authored one the resolver passed.)
    if (slices && ownerId !== undefined) {
      const by = authoredBy?.key ?? this.tables.nodeParentField(ownerId);
      if (by) slices = { ...slices, treeBy: by };
    }
    // ADR-284 Decision 6: rows the server answered for this binding's view are its result — the
    // view does not run on them again; the total is the server's for that query.
    let binding = authored;
    const id = dataCollectionIdOf(authored.collectionId);
    // 필터·정렬 전의 행에 저장 key를 부여해 일정 편집이 같은 원본을 가리키게 한다.
    if (kind === "items" && authored.fieldMap.start) this.takeSource(id);
    // 기간 모듈이 준비되면 loadRouted가 다시 읽는다. 첫 화면에서 전체 일정 노드를 미리 만들지 않는다.
    if (
      !this.calendarQuery &&
      authored.fieldMap.start &&
      kind === "items" &&
      ownerId &&
      this.ownerTypeName(ownerId) === "EventCalendar"
    )
      return [] as CatalogBoundRows;
    const period = recordId
      ? this.calendarPeriod(recordId, authored, id)
      : undefined;
    if (
      recordId &&
      this.currentRoot &&
      kind === "items" &&
      this.calendarQuery
    ) {
      if (period?.request === "here") {
        const collection = this.collections.find((c) => c.id === id);
        if (
          collection &&
          this.calendarQuery.bindLocalCalendar(
            this.currentRoot,
            recordId,
            authored,
            collection,
            this.collectionItems(id),
            () => this.itemSources(),
          )
        )
          return [] as CatalogBoundRows;
      }
      this.calendarQuery.forgetLocalCalendar(this.currentRoot, recordId);
      if (period)
        this.calendarQuery.rememberLocalWindow(
          this.currentRoot,
          recordId,
          period,
        );
    }
    if (period && period.request !== "loadWhole")
      slices = { ...slices, where: period.where };
    // (ADR-342 Decision 9 — a Tree whose server answers a parent's children: its open rows.)
    if (!slices && ownerId !== undefined && kind === "items")
      slices = this.treeNodeSlices(ownerId);
    // (ADR-320 Phase 3 — a list of a filter bar's scope that is not a Table: the scope's tree as
    //  its rows' conditions — a Table's comes with its state's slices.)
    if (!slices && ownerId !== undefined) {
      const tree = this.tables.scopes.treeOfList(ownerId);
      if (tree) slices = { where: this.tables.scopes.rowTree(tree) };
    }
    // (ADR-315 Phase 2 · 3 — the Table's state is its bound view's: an answer to that query is
    //  those rows in that order, and is not filtered · sorted here again.)
    const stated = this.stateRowQuery(
      id,
      authored.query ?? CATALOG_NO_VIEW_QUERY,
      slices,
    );
    // (ADR-315 Phase 5 증분 5g — a server's pages and pinned rows: the page is asked for without
    //  them, they are asked for by key — `syncPinnedRows`.)
    const pinsRefused =
      ownerId !== undefined && this.tables.rowPinsRefused(id, ownerId);
    const servedPins =
      !!slices?.pins &&
      ownerId !== undefined &&
      !pinsRefused &&
      this.collectionRowService(id).remote;
    // (ADR-342 §4.3 — a hierarchy its server answers by parent: the page is its top level. Every
    //  row here already (another reader's plain load came to its end — ADR-325 Decision 6): the
    //  tree is built here from them, as a view of other conditions runs on them.)
    const servedTree =
      !!slices?.tree &&
      ownerId !== undefined &&
      this.tables.nodeTreeRequest(ownerId) !== undefined &&
      !this.wholeComplete(id);
    const asked =
      stated ??
      authored.query ??
      (servedPins || servedTree ? CATALOG_NO_VIEW_QUERY : undefined);
    if (
      asked &&
      ownerId !== undefined &&
      catalogViewReadsOuterRow(asked.queries)
    )
      this.rememberRowQuery(id, ownerId, asked);
    const split = asked
      ? this.viewListOf(
          id,
          asked,
          servedTree ? this.tables.nodeTreeRequest(ownerId!)?.field : undefined,
        )
      : undefined;
    // (ADR-352 Phase 4 — a live Chart keeps a history of one question: the request asked now and the conditions its rows
    //  are read with. Until it is answered the rows held are no answer of its — `stale`.)
    const question =
      kind === "records"
        ? {
            // (A view's own request follows the collection's: that one refused, this one is not asked again.)
            source: `${
              split && this.loadingStates.get(id) === "error"
                ? "failed"
                : split?.completing || this.unanswered(id)
                  ? "stale"
                  : ""
            }\n${JSON.stringify([
              split?.requestKey ?? this.loadedUrls.get(id) ?? id,
              asked && catalogRowQueryKey(asked),
              slices?.where,
              slices?.search,
            ])}`,
          }
        : undefined;
    let servedList: ({ collectionId: string } & CatalogServedList) | undefined;
    if (asked && split) {
      // (ADR-325 Decision 6 — a view of other conditions: its own request's rows, not filtered again.)
      // (ADR-352 Phase 7 — asked again: the view asks when the collection's own load ends.)
      const failed = split.failed && !this.asking(id);
      if (!split.listKey || split.failed)
        return Object.assign([] as CatalogBoundRow[], {
          loadingState: failed ? ("error" as const) : ("loading" as const),
          // A failed request says so (not a search with no matches); a Chart's first page also
          // says it is still coming.
          ...(failed || kind === "records"
            ? {
                notice: failed ? ("failed" as const) : ("loading" as const),
                ...(failed ? { retry: id } : {}),
              }
            : {}),
          ...question,
        }) as CatalogBoundRows;
      // (ADR-327 사용자 결정 2 — a Chart's view whose pages did not all come: it shows nothing, says so.)
      if (split.chartRefused && kind === "records") {
        const again = split.chartRefused === "failed" && this.asking(id);
        return Object.assign([] as CatalogBoundRow[], {
          loadingState: again ? ("loading" as const) : ("idle" as const),
          notice: again ? ("loading" as const) : split.chartRefused,
          ...(split.chartRefused === "failed" && !again ? { retry: id } : {}),
          ...question,
        }) as CatalogBoundRows;
      }
      const depth = split.query.queries.length;
      binding = {
        ...authored,
        query: {
          ...asked,
          served: {
            ...(split.total !== undefined ? { total: split.total } : {}),
            complete: split.cursor === undefined,
            warnings: split.warnings,
            ...(depth < asked.queries.length ? { depth } : {}),
            mode: split.mode,
            ...(stated || servedTree ? { state: true as const } : {}),
          },
        },
      };
      // (ADR-342 §4.3 — a hierarchy's top level asked as its own view list (another binding reads
      //  the collection — user decision 2026-12-14): the children a server answered, under their parents.)
      if (servedTree && ownerId !== undefined)
        slices = this.withServedChildren(id, ownerId, asked, slices!);
      // (ADR-315 Phase 5 증분 5g — the Table's state as its own view list (another binding reads
      //  the collection): its open groups' and its pinned rows' answers, as when it reads alone.)
      if (slices?.groups && stated?.queries.at(-1)?.groupBy)
        slices = this.withServedGroups(id, ownerId, asked, slices);
      if (servedPins) slices = this.withServedPins(id, ownerId!, slices!);
      servedList = this.servedListOf(
        id,
        split.listKey,
        authored,
        asked,
        split.mode,
      );
      if (ownerId !== undefined)
        this.ownerViews.set(displayWindowKey(id, ownerId), split.key);
    } else if (asked) {
      const view = this.serverView(id);
      const loaded = this.loadedViewQueries.get(id);
      const depth = loaded?.queries.length ?? 0;
      if (
        view &&
        loaded &&
        catalogRowQueryKey(loaded) === catalogRowQueryKey(asked, depth) &&
        asked.queries.slice(depth).every(catalogCountOnlyView)
      ) {
        const total = this.loadTotals.get(id);
        const main = this.mainLists.get(id);
        if (main)
          servedList = this.servedListOf(id, main, authored, asked, view.mode);
        binding = {
          ...authored,
          query: {
            ...asked,
            served: {
              ...(total !== undefined ? { total } : {}),
              complete: this.loadArguments.get(id)?.cursor === undefined,
              warnings: view.serialized.warnings.length,
              ...(depth < asked.queries.length ? { depth } : {}),
              mode: view.mode,
              ...(stated || servedTree ? { state: true as const } : {}),
            },
          },
        };
        // (ADR-315 Phase 5 증분 5g — a server's groups: an open group's rows are its answers.)
        if (slices?.groups && stated?.queries.at(-1)?.groupBy)
          slices = this.withServedGroups(id, ownerId, asked, slices);
        // (ADR-342 Decision 8 — the top rows loaded are another hierarchy's: not shown as this one's
        //  until its own top level answers.)
        if (
          servedTree &&
          ownerId !== undefined &&
          this.loadedTreeFields.get(id) !== this.tables.nodeParentField(ownerId)
        )
          return Object.assign([] as CatalogBoundRow[], {
            loadingState: "loading" as const,
          }) as CatalogBoundRows;
        // (ADR-342 §4.3 — the children a server answered by parent, under their parents.)
        if (servedTree && ownerId !== undefined)
          slices = this.withServedChildren(id, ownerId, asked, slices!);
        if (servedPins) slices = this.withServedPins(id, ownerId!, slices!);
      } else if (
        view?.mode === "aggregate" &&
        slices?.groups &&
        stated?.queries.at(-1)?.groupBy
      )
        // (ADR-315 Phase 5 증분 5g — a server's groups not answered yet: no rows but the load —
        //  never the rows held grouped here.)
        return Object.assign([] as CatalogBoundRow[], {
          loadingState: "loading" as const,
        }) as CatalogBoundRows;
      else if (
        authored.query &&
        !this.collections.find((item) => item.id === id)?.useMockData
      )
        binding = {
          ...authored,
          query: {
            ...authored.query,
            loaded: {
              complete: this.loadArguments.get(id)?.cursor === undefined,
            },
          },
        };
    }
    // ADR-310 Phase 7 — a paged list shows its page (its query unit's rows when remote).
    const display =
      ownerId === undefined ? undefined : this.rowDisplayOf(ownerId);
    // A query that fell back to raw pages (e.g. ONE_OF_LIMIT) totals the filtered
    // rows locally. Neither the unfiltered page's totals nor an empty server slot applies.
    if (
      slices?.totals &&
      ownerId !== undefined &&
      (!asked || binding.query?.served)
    ) {
      const query = this.stateRowQuery(
        id,
        authored.query ?? CATALOG_NO_VIEW_QUERY,
        slices,
        "totals",
      );
      // (ADR-342 §4.3 — the totals row the response carried, not asked for apart: that of the request
      //  that answered THESE rows — the collection's own page, or the view list's (another binding
      //  reads the collection too). A search · filter run here over rows the server did not narrow
      //  is no request's: the totals add up here.)
      const here = !!(slices.search || slices.where) && !stated;
      if (!query && !here && this.collectionRowService(id).totalsPath)
        slices = {
          ...slices,
          servedTotals: (split ? split.totals : this.pathTotals.get(id)) ?? {},
        };
      if (query) {
        const answer = this.totalsAnswers.get(ownerId);
        slices = {
          ...slices,
          servedTotals:
            answer?.queryKey === catalogRowQueryKey(query)
              ? (answer.row ?? {})
              : {},
        };
      }
    }
    // (ADR-315 Phase 5 증분 5g — rows a Table of pins none of: its record says so.)
    const marked = <T extends CatalogBoundRows | undefined>(rows: T): T =>
      this.withEditMarks(
        rows && pinsRefused
          ? (Object.assign(rows, { pinsRefused: true as const }) as T)
          : rows,
        id,
        ownerId,
      );
    if (ownerId !== undefined && display?.mode === "pages")
      return marked(this.pageRows(binding, kind, ownerId, display, slices));
    // (A virtual-scrolled list shows every loaded row — the `Virtualizer` puts the visible ones in
    //  the DOM; its end loads the next page as 「더 보기」 does.)
    const window =
      ownerId === undefined
        ? undefined
        : display?.mode === "virtual" || this.readsWholeRows(ownerId)
          ? Number.MAX_SAFE_INTEGER
          : this.displayWindows.get(
              displayWindowKey(binding.collectionId, ownerId),
            );
    const rows = catalogBoundRows(
      binding,
      servedList
        ? this.itemSources(
            new Map([[servedList.collectionId, servedList.listKey]]),
            servedList,
          )
        : this.itemSources(),
      kind,
      window,
      0,
      slices,
      ownerId !== undefined &&
        this.readsLevelRows(ownerId) &&
        this.loadsLevels(id),
    );
    if (!rows) return rows;
    if (ownerId !== undefined) {
      const key = displayWindowKey(binding.collectionId, ownerId);
      if (rows.total !== undefined && rows.total > rows.length)
        this.windowsCut.add(key);
      else this.windowsCut.delete(key);
    }
    const collectionId = dataCollectionIdOf(binding.collectionId);
    const loadingState = this.loadingStates.get(collectionId) ?? "idle";
    // (ADR-327 Decision 9 · 사용자 결정 2 — a Chart's rows short of its query's whole.)
    if (kind === "records") {
      const notice = this.chartRowsNotice(collectionId, split);
      if (
        notice === "refused" ||
        notice === "failed" ||
        (notice === "loading" && this.unread(collectionId))
      )
        return Object.assign([] as CatalogBoundRow[], {
          loadingState,
          notice,
          ...(notice === "failed" ? { retry: collectionId } : {}),
          ...question,
        }) as CatalogBoundRows;
      Object.assign(rows, question);
      if (notice) Object.assign(rows, { notice });
    }
    // (A reload that failed — an empty list says so, not "No results" — as a view's failure does.)
    return marked(
      Object.assign(
        rows,
        loadingState === "error" && kind !== "records"
          ? { loadingState, notice: "failed" as const }
          : { loadingState },
      ),
    );
  }
  /**
   * ADR-325 Decision 8 (사용자 결정 3) — a list the server answered for a view, as a binding reads
   * it: a row the user changed stays where the server put it, an inserted row shows at the end when
   * the view's conditions (judged here) keep it, no move applies. A grouped answer takes no insert.
   */
  private servedListOf(
    collectionId: string,
    listKey: ListKey,
    authored: Parameters<typeof catalogBoundRows>[0],
    asked: CatalogRowQuery,
    mode: "rows" | "aggregate",
  ): { collectionId: string } & CatalogServedList {
    const ref = { ...authored, query: asked };
    return {
      collectionId,
      listKey,
      key: `${mode}\u0000${catalogRowQueryKey(asked)}`,
      admit: (row) =>
        mode === "rows" && catalogRowMatchesQuery(row, ref, this.collections),
    };
  }
  /**
   * ADR-317 Phase 4 — a Table 「Edit marks」's rows with their edit status (`CatalogBoundRow.edit` —
   * the resolver carries it on the Row and Cell records): its data rows by key (`editMarks`), not
   * a group's · a detail · a placeholder. A list without the switch reads no marks (R3).
   */
  private withEditMarks<T extends CatalogBoundRows | undefined>(
    rows: T,
    collectionId: string,
    ownerId: string | undefined,
  ): T {
    if (!rows?.length || ownerId === undefined) return rows;
    const owner = this.graph?.getEntry(ownerId as never);
    const on = owner?.kind === "node" ? owner.props.showEditMarks : undefined;
    if (on?.kind !== "set" || on.value !== true) return rows;
    const marks = this.editMarks(collectionId);
    if (!marks?.size) return rows;
    const visit = (list: readonly CatalogBoundRow[]): CatalogBoundRow[] =>
      list.map((row) => {
        const edit =
          row.group || row.detail || row.placeholder
            ? undefined
            : marks.get(row.key);
        const children = row.children && visit(row.children);
        return edit || children
          ? {
              ...row,
              ...(edit ? { edit } : {}),
              ...(children ? { children } : {}),
            }
          : row;
      });
    // (The rows' own fields — total · load · view … — on the new list.)
    return Object.assign(visit(rows), catalogRowListMeta(rows)) as unknown as T;
  }
  /**
   * ADR-315 Phase 5 증분 5g — the servers' answers to the Tables' pinned rows' requests, by the
   * Table node and its pins (`pinAnswerKey`): the request they answer (its URL · body) and rows.
   */
  private readonly pinAnswers = new Map<
    string,
    /** ADR-325 — the rows are a list in the collection's store (one row, one value everywhere). */
    { url: string; list?: ListKey }
  >();
  /**
   * ADR-315 Phase 5 증분 5g — the servers' answers to an open group's rows (`groupOf`), by the
   * Table node and the group's key: the query they belong to (`catalogRowQueryKey` of the group
   * query — another state's are not these groups'), the request, the rows, and the rows' count
   * when it is not the group's.
   */
  private readonly groupAnswers = new Map<
    string,
    {
      queryKey: string;
      url: string;
      /** A level's group rows (counts · aggregates — not the collection's rows). */
      rows?: readonly Record<string, unknown>[];
      /** ADR-325 — the last level's rows: a list in the collection's store. */
      list?: ListKey;
      mismatch?: number;
    }
  >();
  /** A top-level load owns its child requests. Replacing it also invalidates late replies. */
  private readonly childAnswers = new Map<
    string,
    {
      collectionId: string;
      queryKey: string;
      field: string;
      keys: Set<string>;
      answers: Map<string, { url: string; list?: ListKey }>;
      issues: Map<string, CatalogTreeIssue>;
    }
  >();

  private dropChildAnswers(nodeId: string): void {
    const tree = this.childAnswers.get(nodeId);
    if (!tree) return;
    this.childAnswers.delete(nodeId);
    for (const { list } of tree.answers.values())
      if (list) this.dropStoreList(tree.collectionId, list);
  }

  /** The node's cached child answers — only when they were read for this collection, field and query. */
  private childTreeOf(
    nodeId: string,
    collectionId: string,
    field: string,
    queryKey: string,
  ) {
    const tree = this.childAnswers.get(nodeId);
    return tree &&
      tree.collectionId === collectionId &&
      tree.field === field &&
      tree.queryKey === queryKey
      ? tree
      : undefined;
  }

  private childAnswersOf(
    collectionId: string,
    nodeId: string,
    queryKey: string,
    field: string,
  ) {
    const children = new Map<string, Record<string, unknown>[]>();
    const tree = this.childTreeOf(nodeId, collectionId, field, queryKey);
    if (!tree) return { children };
    for (const [key, answer] of tree.answers)
      if (answer.list)
        children.set(key, this.answerRows(collectionId, answer.list));
    return { children, issues: tree.issues };
  }
  /** ADR-315 Phase 5 증분 5g — groups asked again once for a count that did not match. */
  private readonly groupRetries = new Set<string>();
  /** ADR-315 Phase 5 증분 5g — the servers' totals rows, by the Table node (`syncTotals`). */
  private readonly totalsAnswers = new Map<
    string,
    { queryKey: string; url: string; row?: Readonly<Record<string, unknown>> }
  >();
  /** An open group's answer (`CatalogRowGroups.served`) — none while not answered. */
  private groupAnswerOf(
    collectionId: string,
    nodeId: string,
    path: readonly unknown[],
    queryKey: string,
  ) {
    const answer = this.groupAnswers.get(
      `${nodeId}\u0000${catalogTableGroupKey(path)}`,
    );
    const rows = answer?.list
      ? this.answerRows(collectionId, answer.list)
      : answer?.rows;
    return answer?.queryKey === queryKey && rows
      ? {
          rows,
          ...(answer.mismatch !== undefined
            ? { mismatch: answer.mismatch }
            : {}),
        }
      : undefined;
  }
  /** ADR-325 — a list's rows in the collection's store (none = no answer yet). */
  private answerRows(
    collectionId: string,
    list: ListKey | undefined,
  ): Record<string, unknown>[] {
    return list
      ? (this.shownRows(collectionId, list) as Record<string, unknown>[])
      : [];
  }
  /**
   * ADR-325 — an answer's rows into the collection's store as its own list (a pinned rows' · a
   * group's request): a later request's values win, the changes lie over them.
   */
  private takeAnswer(
    collectionId: string,
    requestKey: RequestKey,
    items: readonly Record<string, unknown>[],
    at: number,
    held?: ListKey,
  ): ListKey {
    const store = this.storeOf(collectionId);
    const dataKey = this.dataKeyOf(collectionId);
    store.accept(requestKey, items, {
      at,
      keyOf: (row) => {
        const key = dataKey(row);
        return key === undefined ? undefined : String(key);
      },
      keyless: "answer",
    });
    const listKey: ListKey = `answer\u0000${requestKey}`;
    if (held && held !== listKey) this.dropStoreList(collectionId, held);
    store.startList(listKey, requestKey);
    return listKey;
  }
  /**
   * ADR-315 Phase 5 증분 5g — the requests a collection's Tables add to its page's (§4.3.2 ·
   * §4.3.3): their pinned rows, their open groups' rows, their totals rows.
   */
  private syncServedRows(collectionId: string): void {
    void this.syncPinnedRows(collectionId);
    void this.syncGroupRows(collectionId);
    void this.syncChildRows(collectionId);
    void this.syncTotals(collectionId);
  }
  /** Every page of a request (a group's rows — no sentinel inside a group: §4.3.2 Phase 5 note). */
  private async loadEveryPage(
    collectionId: string,
    extraAt: (cursor: string | undefined) => {
      query: [string, string][];
      body?: unknown;
    },
    /** ADR-342 — a `{{ parentKey }}` endpoint's load argument for these pages. */
    templateExtra?: Readonly<Record<string, unknown>>,
    reservePage?: () => boolean,
  ): Promise<{
    rows: Record<string, unknown>[];
    total?: number;
    treeCount?: number;
    /** More pages left unread due to a limit or a stalled cursor. */
    capped?: true;
  }> {
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    const endpoint = this.queryEndpoint(collectionId);
    const rows: Record<string, unknown>[] = [];
    let total: number | undefined;
    let treeCount: number | undefined;
    let cursor: string | undefined;
    do {
      if (reservePage && !reservePage()) return { rows, capped: true };
      const answer = await loadCollectionEndpoint(
        endpoint,
        new AbortController().signal,
        this.endpointTemplateFor(collectionId, cursor, templateExtra),
        cursor,
        extraAt(cursor),
      );
      const intake = intakeQueryItems(answer.items, collection);
      rows.push(
        ...(Array.isArray(intake) ? intake : [intake]).filter(
          (item): item is Record<string, unknown> =>
            !!item && typeof item === "object",
        ),
      );
      if (answer.total !== undefined) total = answer.total;
      if (answer.treeCount !== undefined) treeCount = answer.treeCount;
      if (cursor !== undefined && cursor === answer.cursor) break;
      cursor = answer.cursor;
    } while (cursor !== undefined && rows.length < VIEW_LOCAL_LOAD_CAP);
    return {
      rows,
      ...(total !== undefined ? { total } : {}),
      ...(treeCount !== undefined ? { treeCount } : {}),
      ...(cursor !== undefined ? { capped: true as const } : {}),
    };
  }
  /** The Table (and parent-field Tree) records bound to a collection, with their node's binding and authored query. */
  private boundTableRecords(collectionId: string) {
    const graph = this.graph;
    const root = this.currentRoot;
    const out: {
      recordId: string;
      nodeId: string;
      /** The node's authored query at this record (its instance path) — read when asked. */
      authoredQuery: () => CatalogRowQuery | undefined;
    }[] = [];
    if (!graph || !root) return out;
    for (const nodeId of graph.bindingsOf(`data:collection:${collectionId}`)) {
      const entry = graph.getEntry(nodeId as never);
      const binding = entry?.kind === "node" ? entry.binding : undefined;
      if (!binding) continue;
      for (const recordId of root.recordsOfSource(nodeId)) {
        const record = root.domInputs.get(recordId);
        // (ADR-342 Decision 9 — a Tree whose rows name their parent reads its hierarchy as a Table's.)
        if (
          record?.ruleId !== "Table" &&
          !(record?.ruleId === "Tree" && bindsHierarchy(binding.fieldMap))
        )
          continue;
        out.push({
          recordId,
          nodeId,
          authoredQuery: () =>
            binding.view || binding.viewId
              ? catalogBindingQuery(
                  graph,
                  binding,
                  nodeId,
                  this.stateSource(),
                  undefined,
                  componentInstancePath(record, nodeId),
                )
              : CATALOG_NO_VIEW_QUERY,
        });
      }
    }
    return out;
  }
  /**
   * ADR-320 사용자 결정 9 — a field's candidate values from the server, when the endpoint that fills
   * the collection says it answers them (`body` · `querySerialization.facets`): a read of one page
   * of them — the candidate-values chain's views as a request's `where` (the edited condition left
   * out — `viewFacetRequestQueries`) and `facet` (the field · the search · the next page). The values
   * come in as the field's (`intakeQueryItems` — its encoding). Undefined = the endpoint answers
   * none (the loaded rows' candidates stand) · the chain cannot be sent (a computed field).
   */
  serverFacet(collectionId: string):
    | ((
        query: CatalogRowQuery,
        facet: { field: string; search?: string; cursor?: string },
        signal: AbortSignal,
      ) => Promise<{
        values: { value: unknown; count: number }[];
        cursor?: string;
      }>)
    | undefined {
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    const endpoint = collection ? this.endpointFilling(collection) : undefined;
    const format = endpoint?.querySerialization;
    if (
      !collection ||
      collection.useMockData ||
      !endpoint ||
      !format ||
      // (A `body` format — the one that names candidate values.)
      format.kind === "suffix" ||
      format.kind === "none" ||
      format.facets !== true
    )
      return undefined;
    return async (query, facet, signal) => {
      const serialized = serializeViewQueries(
        format,
        {
          queries: catalogCountlessViews(
            viewFacetRequestQueries(query.queries),
          ),
          schema: this.requestSchema(collectionId),
          resolve: catalogRowQueryResolve(query),
          ...this.requestReferences(format),
          ...this.requestPeriods(collectionId),
        },
        endpoint.method,
        undefined,
        { facet },
        endpointUrlKeys(endpoint),
      );
      if (serialized.load === "all" || !serialized.body)
        throw new Error("FACET_NOT_SENT");
      const answer = await loadCollectionFacet(
        endpoint,
        signal,
        this.endpointTemplateFor(collectionId),
        { query: serialized.params, body: serialized.body },
      );
      const rows = intakeQueryItems(
        answer.items.map((item) => ({ [facet.field]: item.value })),
        collection,
      );
      return {
        values: answer.items.map((item, index) => ({
          value: Array.isArray(rows)
            ? ((rows[index] as Record<string, unknown> | undefined)?.[
                facet.field
              ] ?? item.value)
            : item.value,
          count: item.count,
        })),
        ...(answer.cursor !== undefined ? { cursor: answer.cursor } : {}),
      };
    };
  }
  /** A query as a request (`serializeViewQueries` in the endpoint's format · fields). */
  private requestOf(
    collectionId: string,
    query: CatalogRowQuery,
    page?: { cursor?: string },
    items?: Parameters<typeof serializeViewQueries>[4],
    /** ADR-342 — a `{{ parentKey }}` endpoint's load argument for this request. */
    templateExtra?: Readonly<Record<string, unknown>>,
  ) {
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    const endpoint = collection ? this.endpointFilling(collection) : undefined;
    const format = endpoint?.querySerialization;
    if (!endpoint || !format) return undefined;
    const serialized = serializeViewQueries(
      format,
      {
        queries: catalogCountlessViews(query.queries),
        schema: this.requestSchema(collectionId),
        resolve: catalogRowQueryResolve(query),
        ...this.requestReferences(format),
        ...this.requestPeriods(collectionId),
      },
      endpoint.method,
      page,
      items,
      endpointUrlKeys(endpoint),
    );
    if (serialized.load === "all") return undefined;
    const extra = {
      query: serialized.params,
      ...(serialized.body ? { body: serialized.body } : {}),
    };
    const url = endpointRequestKey(
      endpoint,
      this.endpointTemplateFor(collectionId, page?.cursor, templateExtra),
      page?.cursor,
      extra,
    );
    return url ? { extra, url } : undefined;
  }
  /**
   * ADR-315 Phase 5 증분 5g — an open group's rows a server answers (§4.3.2): one request a group
   * — the Table's `where` · sort and `groupOf` its values; the next level's group query when
   * more levels follow. Every page of it loads (a group's rows have no sentinel of their own —
   * its count bounds them). An answer whose count is not the group's: the group query is asked
   * again once, then the group row says so (`mismatch`, §4.3.3).
   */
  private async syncGroupRows(collectionId: string): Promise<void> {
    let retry = false;
    const requests = catalogRequestSlots(CATALOG_GROUP_REQUESTS_AT_ONCE);
    for (const { recordId, nodeId, authoredQuery } of this.boundTableRecords(
      collectionId,
    )) {
      const slices = this.recordRowSlices(recordId);
      const groups = slices?.groups;
      const authored = groups ? authoredQuery() : undefined;
      if (!authored) continue;
      const main = this.stateRowQuery(collectionId, authored, slices, 0);
      if (!groups || !main?.queries.at(-1)?.groupBy) continue;
      const loaded = this.loadedViewQueries.get(collectionId);
      const queryKey = catalogRowQueryKey(main);
      // (The group rows are the collection's own load (one view), or — another binding reads the
      //  collection — the Table's own view list (ADR-325 Decision 6).)
      const own = !!loaded && catalogRowQueryKey(loaded) === queryKey;
      const split = own ? undefined : this.viewListOf(collectionId, main);
      if (!own && !split?.listKey) continue;
      const open = (key: string) =>
        groups.expanded === "all" || groups.expanded.includes(key);
      let changed = false;
      // (The open groups of a level are asked for at once, a few at a time — each one's own pages
      //  in turn, its next level once it has answered. One after another, 12 open groups at
      //  100 ms an answer kept a sort's rows waiting 2.8 s, 2026-11-25.)
      const walk = async (
        rows: readonly Record<string, unknown>[],
        depth: number,
        outer: readonly unknown[],
      ): Promise<void> => {
        const query =
          this.stateRowQuery(collectionId, authored, slices, depth + 1) ??
          authored;
        const deeper = depth + 1 < groups.keys.length;
        await Promise.all(
          rows.map(async (row) => {
            const path = [...outer, row[groups.keys[depth]!] ?? null];
            const groupKey = catalogTableGroupKey(path);
            if (!open(groupKey)) return;
            const groupOf = {
              by: groups.keys.slice(0, depth + 1),
              values: path,
            };
            const first = this.requestOf(collectionId, query, undefined, {
              groupOf,
            });
            if (!first) return;
            const key = `${nodeId}\u0000${groupKey}`;
            let answer = this.groupAnswers.get(key);
            if (answer?.url !== first.url || answer.queryKey !== queryKey) {
              const heldList = answer?.list;
              this.groupAnswers.set(
                key,
                (answer = { queryKey, url: first.url }),
              );
              const at = this.startRequest();
              const got = await requests(() =>
                this.loadEveryPage(
                  collectionId,
                  (cursor) =>
                    this.requestOf(
                      collectionId,
                      query,
                      cursor === undefined ? undefined : { cursor },
                      { groupOf },
                    )?.extra ?? first.extra,
                ),
              ).finally(() => this.endRequest(at));
              if (this.groupAnswers.get(key) !== answer) return;
              // (The rows the answer has: the next level's counts, else the server's total.)
              const count = Number(row[CATALOG_GROUP_ROW_COUNT]);
              const rowsOf = deeper
                ? got.rows.reduce(
                    (sum, item) =>
                      sum + (Number(item[CATALOG_GROUP_ROW_COUNT]) || 0),
                    0,
                  )
                : (got.total ?? got.rows.length);
              const retryKey = `${queryKey}\u0000${key}`;
              if (Number.isFinite(count) && rowsOf !== count) {
                if (!this.groupRetries.has(retryKey)) {
                  this.groupRetries.add(retryKey);
                  this.groupAnswers.delete(key);
                  retry = true;
                  return;
                }
                console.warn(
                  `[CatalogPreview] ${collectionId}: the group ${groupKey} counts ${count} rows, the server's answer to its rows has ${rowsOf} — said on its row.`,
                );
              }
              answer = {
                queryKey,
                url: first.url,
                // (The last level's rows are the collection's — the store's; a level's are groups.)
                ...(deeper
                  ? { rows: got.rows }
                  : {
                      list: this.takeAnswer(
                        collectionId,
                        `group ${first.url}`,
                        got.rows,
                        at,
                        heldList,
                      ),
                    }),
                ...(Number.isFinite(count) && rowsOf !== count
                  ? { mismatch: rowsOf }
                  : {}),
              };
              this.groupAnswers.set(key, answer);
              changed = true;
            }
            if (answer.rows && deeper) await walk(answer.rows, depth + 1, path);
          }),
        );
      };
      await walk(
        split
          ? this.answerRows(collectionId, split.listKey)
          : (this.collectionItems(collectionId) as Record<string, unknown>[]),
        0,
        [],
      );
      if (changed) {
        const errors = this.currentRoot?.refreshNodes(new Set([nodeId]));
        if (errors?.length)
          console.error("[CatalogPreview] groups:", ...errors);
        this.changed();
      }
    }
    // (A count that did not match: the group query once more — its answer asks the rows again.)
    if (retry) await this.reload(collectionId, "filtering");
  }
  /**
   * ADR-342 §4.3 — the child rows a server answers by parent (`childrenOf`): one request per open
   * parent whose row says it has children (all of its pages — a parent's children are followed to
   * the end, 사용자 결정 5; a branch past the load cap is not opened), a few at a time, the next level
   * once a parent has answered. A parent already answered for the same request is not asked again.
   */
  private async syncChildRows(collectionId: string): Promise<void> {
    const requests = catalogRequestSlots(CATALOG_GROUP_REQUESTS_AT_ONCE);
    const dataKey = this.dataKeyOf(collectionId);
    for (const { recordId, nodeId, authoredQuery } of this.boundTableRecords(
      collectionId,
    )) {
      const tree = this.tables.tableTreeRequest(recordId);
      const slices = tree ? this.recordRowSlices(recordId) : undefined;
      const authored = tree && slices?.tree ? authoredQuery() : undefined;
      if (!tree || !slices?.tree || !authored) continue;
      const main =
        this.stateRowQuery(collectionId, authored, slices, 0) ?? authored;
      const loaded = this.loadedViewQueries.get(collectionId);
      const queryKey = catalogRowQueryKey(main);
      // (The top level is the collection's own load (one view), or — another binding reads the
      //  collection — this hierarchy's own view list (ADR-325 Decision 6, user decision 2026-12-14).)
      const own = !!loaded && catalogRowQueryKey(loaded) === queryKey;
      const split = own
        ? undefined
        : this.viewListOf(collectionId, main, tree.field);
      if (!own && !split?.listKey) continue;
      // (A row whose key is the reserved top value: the top and its children are one request.)
      const reserved = this.treeReservedTop(collectionId);
      const collides = (rows: readonly Record<string, unknown>[]) =>
        reserved !== undefined &&
        rows.some((row) => {
          const key = dataKey(row);
          return key !== undefined && String(key) === reserved;
        });
      const roots = split
        ? this.answerRows(collectionId, split.listKey)
        : (this.collectionItems(collectionId) as Record<string, unknown>[]);
      if (collides(roots)) {
        this.failView(collectionId, "treeTopCollision");
        return;
      }
      let cache = this.childTreeOf(nodeId, collectionId, tree.field, queryKey);
      if (!cache) {
        this.dropChildAnswers(nodeId);
        cache = {
          collectionId,
          queryKey,
          field: tree.field,
          keys: new Set(),
          answers: new Map(),
          issues: new Map(),
        };
        this.childAnswers.set(nodeId, cache);
      }
      for (const root of roots) {
        const id = dataKey(root);
        if (id !== undefined) cache.keys.add(String(id));
      }
      const { answers, issues, keys } = cache;
      // (A row is open by its item key — what the component names it by, which may not be the key
      //  its children point at.)
      const expanded = slices.tree.expanded;
      const valueField = cascaderFieldKey(
        this.collections.find((item) => item.id === collectionId),
        this.tables.tableFieldMap(recordId)?.value,
      );
      const open = (row: Readonly<Record<string, unknown>>, key: string) =>
        expanded === "all" ||
        expanded.includes(valueField ? itemKey(row, 0, valueField) : key);
      const keyField = this.keyFieldKeyOf(collectionId);
      let changed = false;
      const walk = async (
        rows: readonly Record<string, unknown>[],
      ): Promise<void> => {
        await Promise.all(
          rows.map(async (row) => {
            const parentKey = dataKey(row);
            if (parentKey === undefined) return;
            const key = String(parentKey);
            const says = tree.hasChildren ? row[tree.hasChildren] : undefined;
            if (!(says === true || says === "true" || says === 1)) return;
            if (!open(row, key)) return;
            const asking = (cursor: string | undefined) =>
              this.requestOf(
                collectionId,
                main,
                cursor === undefined ? undefined : { cursor },
                {
                  childrenOf: {
                    field: tree.field,
                    parent: key,
                    ...(keyField ? { keyField } : {}),
                  },
                },
                { parentKey: key },
              );
            const first = asking(undefined);
            if (!first) return;
            let answer = answers.get(key);
            if (answer?.url !== first.url) {
              if (answer?.list) {
                for (const child of this.answerRows(collectionId, answer.list))
                  keys.delete(String(dataKey(child)));
                this.dropStoreList(collectionId, answer.list);
              }
              answer = { url: first.url };
              answers.set(key, answer);
              issues.delete(key);
              const current = () =>
                this.childAnswers.get(nodeId) === cache &&
                answers.get(key) === answer;
              const at = this.startRequest();
              const got = await requests(() =>
                this.loadEveryPage(
                  collectionId,
                  (cursor) => asking(cursor)?.extra ?? first.extra,
                  { parentKey: key },
                  current,
                ),
              )
                .catch(() => undefined)
                .finally(() => this.endRequest(at));
              if (!current()) return;
              changed = true;
              if (!got) {
                answers.delete(key);
                issues.set(key, "failed");
                return;
              }
              if (collides(got.rows)) {
                this.failView(collectionId, "treeTopCollision");
                return;
              }
              if (got.capped || got.rows.length > VIEW_LOCAL_LOAD_CAP) {
                issues.set(key, "capped");
                return;
              }
              // Validate the entire branch before accepting any row into the collection store.
              // A duplicate there would overwrite its first parent's row (or the parent itself).
              const answered = tree.parentFromRequest
                ? withAskedParent(got.rows, tree.field, parentKey)
                : got.rows;
              const fresh = new Set<string>();
              for (const child of answered) {
                const id = dataKey(child);
                const parent = child[tree.field];
                if (
                  id === undefined ||
                  parent == null ||
                  String(parent) !== key ||
                  keys.has(String(id)) ||
                  fresh.has(String(id))
                ) {
                  issues.set(key, "mismatch");
                  return;
                }
                fresh.add(String(id));
              }
              if (got.total !== undefined && fresh.size !== got.total) {
                issues.set(key, "mismatch");
                return;
              }
              for (const id of fresh) keys.add(id);
              answer.list = this.takeAnswer(
                collectionId,
                `children ${nodeId} ${first.url}`,
                answered,
                at,
              );
            }
            if (answer.list)
              await walk(this.answerRows(collectionId, answer.list));
          }),
        );
      };
      await walk(roots);
      if (this.childAnswers.get(nodeId) !== cache) return;
      if (changed) {
        const errors = this.currentRoot?.refreshNodes(new Set([nodeId]));
        if (errors?.length)
          console.error("[CatalogPreview] children:", ...errors);
        this.changed();
      }
    }
  }
  /**
   * ADR-315 Phase 5 증분 5g — a Table's totals row its server answers (§4.3.2): a group query
   * without fields over the Table's `where` — one row of each Column's aggregate.
   */
  private async syncTotals(collectionId: string): Promise<void> {
    for (const { recordId, nodeId, authoredQuery } of this.boundTableRecords(
      collectionId,
    )) {
      const slices = this.recordRowSlices(recordId);
      const authored = slices?.totals ? authoredQuery() : undefined;
      if (!slices?.totals || !authored) continue;
      const query = this.stateRowQuery(
        collectionId,
        authored,
        slices,
        "totals",
      );
      const request = query && this.requestOf(collectionId, query);
      if (!query || !request) continue;
      const queryKey = catalogRowQueryKey(query);
      const held = this.totalsAnswers.get(nodeId);
      if (held?.url === request.url && held.queryKey === queryKey) continue;
      const answer = { queryKey, url: request.url };
      this.totalsAnswers.set(nodeId, answer);
      try {
        const got = await this.loadEveryPage(collectionId, () => request.extra);
        if (this.totalsAnswers.get(nodeId) !== answer) continue;
        this.totalsAnswers.set(nodeId, { ...answer, row: got.rows[0] ?? {} });
        const errors = this.currentRoot?.refreshNodes(new Set([nodeId]));
        if (errors?.length)
          console.error("[CatalogPreview] totals:", ...errors);
        this.changed();
      } catch (error) {
        console.warn(
          `[CatalogPreview] ${collectionId} 의 합계를 읽지 못했다:`,
          error,
        );
      }
    }
  }
  /** Requests and local queries must agree on derived fields and source encodings. */
  private requestSchema(collectionId: string) {
    return viewRunSchema(
      this.collections.find((item) => item.id === collectionId)?.schema,
    );
  }
  /**
   * ADR-315 Phase 5 증분 5g — the pinned rows of a collection's Tables whose server pages its rows
   * (breakdown §4.3.3 · §5.4): one request a Table — its `where` (without it under 「Keep pinned
   * rows」 — the authored view's only) and `keys.only` its pinned keys, no page. A request that
   * has not changed is not sent again; an answer with more rows than the keys is said (§4.3.3).
   */
  private async syncPinnedRows(collectionId: string): Promise<void> {
    const name =
      this.collections.find((item) => item.id === collectionId)?.name ??
      collectionId;
    const loads: Promise<void>[] = [];
    for (const { recordId, nodeId, authoredQuery } of this.boundTableRecords(
      collectionId,
    )) {
      const request = this.tables.tablePinRequest(recordId);
      const pinned = this.tables.tableStates.get(recordId)?.pinnedRows;
      const authored = request && pinned ? authoredQuery() : undefined;
      if (!request || !pinned || !authored) continue;
      const query = request.keep
        ? authored
        : (this.stateRowQuery(
            collectionId,
            authored,
            this.recordRowSlices(recordId),
          ) ?? authored);
      const asked = this.requestOf(collectionId, query, undefined, {
        keys: { field: request.field, only: request.keys },
      });
      const key = pinAnswerKey(nodeId, pinned);
      const held = this.pinAnswers.get(key);
      if (!asked || held?.url === asked.url) continue;
      // (Asked: the answer this request brings replaces the one held — a later request wins.)
      this.pinAnswers.set(key, {
        url: asked.url,
        ...(held?.list ? { list: held.list } : {}),
      });
      const at = this.startRequest();
      loads.push(
        (async () => {
          const { rows: items } = await this.loadEveryPage(
            collectionId,
            () => asked.extra,
          ).finally(() => this.endRequest(at));
          if (this.pinAnswers.get(key)?.url !== asked.url) return;
          if (items.length > new Set(request.keys).size)
            console.warn(
              `[CatalogPreview] ${name}: the pinned rows' request (${request.keys.length} keys) was answered with ${items.length} rows — not a request by key; the rows of those keys are pinned.`,
            );
          this.pinAnswers.set(key, {
            url: asked.url,
            list: this.takeAnswer(
              collectionId,
              `pins ${asked.url}`,
              items,
              at,
              held?.list,
            ),
          });
          const errors = this.currentRoot?.refreshNodes(new Set([nodeId]));
          if (errors?.length)
            console.error("[CatalogPreview] pinned rows:", ...errors);
          this.changed();
        })().catch((error: unknown) =>
          console.warn(
            `[CatalogPreview] ${name} 의 고정 행을 읽지 못했다:`,
            error,
          ),
        ),
      );
    }
    await Promise.all(loads);
  }
  /**
   * An endpoint's `{{ }}` (route params · variables) read from the session's state, each on its
   * own: an empty value is not one (Home has no `:id` — `/users/` is another resource).
   */
  private endpointTemplateFor(
    collectionId: string,
    cursor?: string,
    /** ADR-310 Phase 7 — a page list's own `page` · `pageSize`. */
    extra?: Readonly<Record<string, unknown>>,
  ) {
    // (The load's arguments as it starts — a later `setFilterText` is a later load's.)
    const args = { ...this.loadArguments.get(collectionId), cursor, ...extra };
    return (text: string): string | undefined => {
      const graph = this.graph;
      if (!graph) return undefined;
      const source = this.stateSource();
      let unresolved = false;
      const value = text.replace(/\{\{[^}]*\}\}/g, (template) => {
        // `load({cursor, filterText, sortDescriptor})` — empty until given.
        const path =
          /^\{\{\s*([A-Za-z_$][\w$]*)((?:\.[A-Za-z_$][\w$]*)*)\s*\}\}$/.exec(
            template,
          );
        if (
          path &&
          (ENDPOINT_LOAD_ARGUMENTS as readonly string[]).includes(path[1]!)
        ) {
          let value: unknown = args[path[1] as keyof typeof args];
          for (const segment of (path[2] ?? "").split(".").filter(Boolean))
            value =
              value !== null && typeof value === "object"
                ? (value as Record<string, unknown>)[segment]
                : undefined;
          return typeof value === "string" || typeof value === "number"
            ? String(value)
            : "";
        }
        const part = catalogBindingKey(graph, template, undefined, source);
        if (!part || part.includes("{{")) unresolved = true;
        return part ?? "";
      });
      return unresolved ? undefined : value;
    };
  }
  /** ADR-324 — a collection's 「모아서 저장」 setting (the document entry's). */
  private saveSettingsOf(collectionId: string) {
    const entry = this.graph?.getEntry(
      `data:collection:${collectionId}` as never,
    ) as CollectionEntry | undefined;
    return entry?.kind === "collection" ? entry.save : undefined;
  }
  /** ADR-324 — the records reading a 「모아서 저장」 collection's `changes` values read again. */
  private refreshChangesReaders(collectionId: string): unknown[] {
    if (!this.saveSettingsOf(collectionId) || !this.currentRoot) return [];
    return this.currentRoot.refreshState(
      new Set([
        CATALOG_CHANGES_ROOT,
        `${CATALOG_CHANGES_ROOT}:${collectionId}`,
      ]),
    );
  }
  /**
   * ADR-324 — the 「변경 저장」 Do: a 「모아서 저장」 collection's changes sent as its `save`
   * declares (or a rows' choice — 「내 값으로 다시 저장」 · 「이 행에 적용」).
   */
  saveChanges(
    collectionId: string,
    choice?: { scope: SaveScope; keys?: readonly string[] },
  ): Promise<SaveResult> {
    return this.saver.save(collectionId, choice);
  }
  /** ADR-324 — the 「변경 취소」 Do: the changes not being sent (the given rows · the conflicted). */
  discardUnsaved(
    collectionId: string,
    keys?: readonly string[],
    scope?: "conflicts" | "pending",
  ): void {
    if (this.saveSettingsOf(collectionId))
      this.saver.discard(collectionId, keys, scope);
    else this.discardChanges(collectionId, keys);
  }
  /** ADR-324 Decision 8 — some 「모아서 저장」 collection holds an unsaved change (leave warning). */
  hasUnsavedChanges(): boolean {
    return this.saver.anyUnsaved(this.stores.keys());
  }
  /** ADR-324 — a row's save status (its edit mark). */
  rowSaveState(collectionId: string, key: string) {
    return this.saver.rowState(collectionId, key);
  }
  /** A collection's execution policy (ADR-218) — the document entry's; the Builder's Preview never reads it. */
  private executionPolicyOf(collectionId: string) {
    const entry = this.graph?.getEntry(
      `data:collection:${collectionId}` as never,
    ) as CollectionEntry | undefined;
    return entry?.kind === "collection" ? entry.executionPolicy : undefined;
  }
  /** A published app's `interval` collections: the timer of each one's next load, by collection id. */
  private intervalLoads = new Map<
    string,
    { seconds: number; timer: ReturnType<typeof setTimeout> }
  >();
  /**
   * A published app's `interval` policy (the Builder's `useExecutionPolicyScheduler`, here): each
   * period the collection's first page loads again — the next period starts when that load ended
   * (never two at once). A period is skipped while a load is in flight. An unsaved change stays over
   * the rows it brings (ADR-325 Decision 5 — the 2026-11-26 rule that skipped a period for one is
   * gone). The lists keep their rows meanwhile (`idle` — a refresh, not a first load).
   */
  private syncIntervalLoads(): void {
    if (!this.options.standalone) return;
    const wanted = new Map<string, number>();
    for (const collection of this.collections) {
      if (!collection.id || collection.useMockData) continue;
      const policy = this.executionPolicyOf(collection.id);
      if (policy?.mode !== "interval" || !this.endpointFilling(collection))
        continue;
      wanted.set(collection.id, policy.intervalSec ?? 30);
    }
    for (const [id, load] of this.intervalLoads)
      if (wanted.get(id) !== load.seconds) {
        clearTimeout(load.timer);
        this.intervalLoads.delete(id);
      }
    const schedule = (id: string, seconds: number) => {
      const timer = setTimeout(() => {
        if (this.intervalLoads.get(id)?.timer !== timer) return;
        const next = () => {
          if (this.intervalLoads.get(id)?.timer === timer)
            schedule(id, seconds);
        };
        // (ADR-325 Decision 5 — a load keeps the unsaved changes over its rows: no period is skipped
        //  for them, only while a load is in flight.)
        if (this.loadControllers.has(id)) return next();
        this.reload(id, "idle")
          .catch((error: unknown) =>
            console.warn(`[CatalogPreview] ${id} 를 읽지 못했다:`, error),
          )
          .then(next);
      }, seconds * 1000);
      this.intervalLoads.set(id, { seconds, timer });
    };
    for (const [id, seconds] of wanted)
      if (!this.intervalLoads.has(id)) schedule(id, seconds);
  }
  /**
   * ADR-343 Decision 5 — when the viewer's day turns, the reference instant moves and every bound
   * list reads its rows again (a day-grained view's key is the date; an instant-grained one reads
   * the new instant). One timer to the next local midnight, then again.
   */
  private startDayClock(): void {
    if (this.disposed) return;
    const timeZone = resolveScheduleTimeZone(undefined);
    const now = sessionNow();
    const nextDay = scheduleWallDayStart(
      scheduleWallDay(scheduleWallOf(now, timeZone)) + SCHEDULE_DAY_MS,
      timeZone,
    );
    clearTimeout(this.dayClockTimer);
    this.dayClockTimer = setTimeout(
      () => {
        if (this.disposed) return;
        this.clockNow = sessionNow();
        // (A request that carries the time — an as-of parameter, a period in a body — is another
        //  request now: what the server answered for yesterday is asked again.)
        this.loadRouted("filtering");
        const errors = this.currentRoot?.refreshRows() ?? [];
        if (errors.length) console.error("[CatalogPreview] clock:", ...errors);
        this.changed();
        this.startDayClock();
      },
      Math.max(1000, nextDay - now + 500),
    );
  }
  /** Let the session go: its timers stop (a published app replaced by another project). */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    clearTimeout(this.dayClockTimer);
    for (const stop of this.stopRuntimeSubscriptions.splice(0)) stop();
    for (const load of this.intervalLoads.values()) clearTimeout(load.timer);
    this.intervalLoads.clear();
    clearTimeout(this.viewReloadTimer);
  }
  /**
   * A router loader (`useAsyncList({ load })` fetching `/users/${id}`): each API collection whose
   * query endpoint reads a template loads when the shown path · data give another URL than its
   * last load — once per URL; a template that does not resolve (another page) loads nothing.
   */
  private loadRouted(state: CatalogLoadingState = "loading"): void {
    this.clockNow = sessionNow();
    this.syncIntervalLoads();
    this.sweepStores();
    for (const collection of this.collections) {
      if (!collection.id) continue;
      if (!this.calendarQuery && this.calendarReads(collection.id)) {
        this.calendarQueryLoad ??= import("./eventCalendarQuery")
          .then((module) => {
            if (this.disposed) return;
            this.calendarQuery = module;
            this.currentRoot?.refreshRows();
            this.loadRouted(state);
            this.changed();
          })
          .catch((error) => {
            this.calendarQueryLoad = undefined;
            console.error(
              "[CatalogPreview] 일정 기간 조회를 불러오지 못했습니다.",
              error,
            );
          });
        continue;
      }
      if (collection.useMockData) continue;
      try {
        this.loadRoutedOne(
          collection as CollectionDataSource & { id: string },
          state,
        );
      } finally {
        // (ADR-325 Decision 6 — views of other conditions: each its own request, unless the
        //  whole rows are here — or on their way: a load of the collection's own in flight asks
        //  again when it ends.)
        if (this.endpointFilling(collection)) this.syncViewLists(collection.id);
        // (A hierarchy asked as its own view list: a parent opened since asks its children — the
        //  collection's own load may be the Builder's, which never comes here.)
        if (
          [...(this.viewLists.get(collection.id)?.values() ?? [])].some(
            (entry) => entry.tree !== undefined && entry.listKey,
          )
        )
          void this.syncChildRows(collection.id);
        this.syncReferenceList(collection.id);
      }
    }
  }
  /**
   * ADR-325 (수명 — G4) — what no reader reads goes: a collection gone takes its store; a paged
   * list · a Table gone takes its list (and the rows no other list holds — a row with a change or a
   * send stays, `dropResult`).
   */
  private sweepStores(): void {
    const graph = this.graph;
    if (!graph) return;
    const live = new Set(this.collections.map((item) => item.id));
    for (const id of [...this.stores.keys()])
      if (!live.has(id)) {
        this.stores.delete(id);
        this.mainLists.delete(id);
        this.viewLists.delete(id);
        this.referenceLists.get(id)?.controller.abort();
        this.referenceLists.delete(id);
        this.viewlessLoads.delete(id);
        this.narrowedLoads.delete(id);
        for (const key of [...this.sourceRows.keys()])
          if (key.startsWith(`${id}\u0000`)) this.sourceRows.delete(key);
        for (const key of [...this.shownCache.keys()])
          if (key.startsWith(`${id}\u0000`)) this.shownCache.delete(key);
      }
    const gone = (nodeId: string) =>
      graph.getEntry(nodeId as never)?.kind !== "node";
    const drop = (list: ListKey | undefined) => {
      if (!list) return;
      for (const store of this.stores.values()) store.dropList(list);
      for (const key of [...this.shownCache.keys()])
        if (key.includes(`\u0000${list}\u0000`)) this.shownCache.delete(key);
    };
    for (const [key, unit] of [...this.pageUnits]) {
      const owner = key.slice(key.indexOf("\u0001") + 1);
      if (!gone(owner)) continue;
      unit.request?.abort();
      this.pageUnits.delete(key);
      drop(unit.list);
    }
    for (const [key, answer] of [...this.pinAnswers])
      if (gone(key.slice(0, key.indexOf("\u0000")))) {
        this.pinAnswers.delete(key);
        drop(answer.list);
      }
    for (const [key, answer] of [...this.groupAnswers])
      if (gone(key.slice(0, key.indexOf("\u0000")))) {
        this.groupAnswers.delete(key);
        drop(answer.list);
      }
    for (const [node, tree] of this.childAnswers)
      if (gone(node) || !live.has(tree.collectionId))
        this.dropChildAnswers(node);
  }
  /** `loadRouted` for one collection (its own load). */
  private loadRoutedOne(
    collection: CollectionDataSource & { id: string },
    state: CatalogLoadingState,
  ): void {
    const endpoint = this.endpointFilling(collection);
    // (ADR-284: a view the request carries — a variable it reads gives another request. ADR-291:
    // a view that runs here over every row is the session's load too.)
    const viewed =
      !!this.uniqueView(collection.id) || this.viewLoadsAll(collection.id);
    // (An endpoint that pages — `cursorPath` — is the session's to load: the cursor is its. A
    //  published app's session loads the plain ones too — no Builder does — unless the author
    //  left the load to a rule: `manual`.)
    if (
      !endpoint ||
      !(
        endpointReadsTemplate(endpoint) ||
        endpoint.responseMapping?.cursorPath ||
        viewed ||
        (this.options.standalone &&
          executionModeOf(this.executionPolicyOf(collection.id)) !== "manual")
      )
    ) {
      // (Its view no longer goes with the request: the rows the server filtered for it go —
      // the Builder's load shows again.)
      if (this.viewLoaded.delete(collection.id)) {
        this.loadedUrls.delete(collection.id);
        this.loadTotals.delete(collection.id);
        this.overLocalCap.delete(collection.id);
        this.dropMainList(collection.id);
        this.loadedViewQueries.delete(collection.id);
        this.loadedTreeFields.delete(collection.id);
        const errors =
          this.currentRoot?.refreshRows(
            new Set([`data:collection:${collection.id}`]),
          ) ?? [];
        if (errors.length) console.error("[CatalogPreview] view:", ...errors);
      }
      return;
    }
    if (viewed) this.viewLoaded.add(collection.id);
    const url = endpointRequestKey(
      endpoint,
      this.endpointTemplateFor(collection.id),
      undefined,
      this.viewRequest(collection.id),
    );
    // (ADR-342 Decision 8 — the request's text the same, the hierarchy another: the rows loaded are
    //  another hierarchy's answer (or a whole read's levels), never this one's top level — the
    //  collection is read again, and the rows stay hidden until that answer is taken.)
    const prior = this.loadedTreeFields.get(collection.id);
    const topView = this.uniqueView(collection.id);
    const switched =
      !!url &&
      prior !== undefined &&
      !!topView?.tree &&
      prior !== topView.tree.field;
    if (!url || (this.loadedUrls.get(collection.id) === url && !switched)) {
      // (ADR-342 §4.3 — a hierarchy whose top level asks nothing a plain page does not (a template
      //  · a flat format with no top parameter): the rows loaded already are that request's answer.)
      const top = topView;
      if (
        url &&
        top?.tree &&
        top.serialized.load !== "all" &&
        !top.serialized.warnings.length
      ) {
        this.loadedViewQueries.set(collection.id, top.query);
        this.loadedTreeFields.set(collection.id, top.tree.field);
      }
      // (ADR-315 Phase 5 증분 5g — the page's request the same, a pinned rows' one may not be:
      //  「Keep pinned rows」 turned on · off.)
      if (url) this.syncServedRows(collection.id);
      // (ADR-315 Phase 5 증분 5g — the same request, and a Table that now reads every row: a
      //  grouping · a totals row · a tree turned on. The pages not loaded yet load.)
      //  (… or the levels of a tree the server answers by parent, once its order runs here.)
      if (
        url &&
        (this.loadArguments.get(collection.id)?.cursor !== undefined
          ? this.loadsWhole(collection.id)
          : this.treeUnread(collection.id))
      )
        this.loadAll(collection.id).catch((error: unknown) =>
          console.warn(
            `[CatalogPreview] ${collection.name ?? collection.id} 의 모든 행을 읽지 못했다:`,
            error,
          ),
        );
      return;
    }
    this.loadedUrls.set(collection.id, url);
    this.reload(collection.id, state, true).catch((error: unknown) =>
      console.warn(
        `[CatalogPreview] ${collection.name ?? collection.id} 를 읽지 못했다:`,
        error,
      ),
    );
  }

  /** A Table record's server sort: its bound collection and the sort by field, else undefined. */
  private serverSort(
    tableId: string,
    sort: CatalogTableSortItem | undefined,
  ):
    | { collectionId: string; sortDescriptor: CatalogTableSort | undefined }
    | undefined {
    const root = this.currentRoot;
    const graph = this.graph;
    const table = root?.domInputs.get(tableId);
    if (!root || !graph || !table) return undefined;
    const source = graph.getEntry(table.sourceId as never);
    const binding = source?.kind === "node" ? source.binding : undefined;
    if (!binding) return undefined;
    const collectionId = dataCollectionIdOf(binding.collectionId);
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    const endpoint =
      collection && !collection.useMockData
        ? this.endpointFilling(collection)
        : undefined;
    if (!endpoint || !endpointReadsTemplate(endpoint, "sortDescriptor"))
      return undefined;
    // (ADR-338 — a reference cell is no field of the server's: sorted here, over every row.)
    if (sort && this.referenceCellKeys(collectionId).has(sort.column))
      return undefined;
    // (The state names the Column by its Column key — the field the server sorts by.)
    return {
      collectionId,
      sortDescriptor: sort && {
        column: sort.column,
        direction: sort.direction,
      },
    };
  }
  /**
   * The view's rule runtime writes records' runtime props (`CatalogPreviewInteractions`): a sort
   * the session restored is told to RAC through it — the header's indicator and `aria-sort`.
   */
  attachRuntimeProps(
    write: (id: string, patch: Readonly<Record<string, unknown>>) => void,
    read?: ScheduleRuntimeReader,
  ): void {
    this.runtimePropsWriter = write;
    this.readScheduleRuntime = read;
    if (this.options.tableStateStorage) this.restoreResizablePanels();
    for (const tableId of [...(this.tablesIfReady?.pendingSortEchoes ?? [])])
      this.tables.echoTableSort(tableId);
    this.tablesIfReady?.echoColumnChoosers();
  }
  /**
   * ADR-318 Phase 5 (사용자 결정 5) — a Panel of a 「Remember sizes」 Group: the browser keeps its share
   * and collapse (the runtime props the view's rule runtime wrote). Publish only — the Builder's
   * Preview has no storage.
   */
  rememberRuntimeProps(
    id: string,
    patch: Readonly<Record<string, unknown>>,
  ): void {
    if ("expandedKeys" in patch) this.expandTree(id, patch.expandedKeys);
    if (
      this.calendarQuery &&
      ("referenceDate" in patch ||
        "value" in patch ||
        "selectedKeys" in patch ||
        "isSelected" in patch)
    ) {
      const root = this.currentRoot;
      const record = root?.domInputs.get(id);
      let owner = record;
      if (
        record &&
        ((record.ruleId === "Select" && record.props.slot === "view") ||
          (record.ruleId === "ToggleButtonGroup" &&
            record.props.slot === "display") ||
          (record.ruleId === "ToggleButton" &&
            record.props.slot === "resources"))
      ) {
        // (The header's view controls — period · display · 「Resources」 — past its Toolbar, 2026-12-08.)
        owner =
          root &&
          eventCalendarOwnerOf(
            record,
            (key) => root.domInputs.get(key),
            root.typeOf,
          );
      }
      if (root && owner?.ruleId === "EventCalendar") {
        const entry = this.graph?.getEntry(owner.sourceId as never);
        if (
          entry?.kind === "node" &&
          entry.binding &&
          !this.calendarQuery.localCalendarRows(root, owner.id)
        ) {
          const period = this.calendarPeriod(
            owner.id,
            entry.binding,
            dataCollectionIdOf(entry.binding.collectionId),
          );
          if (!this.calendarQuery.localWindowCovers(root, owner.id, period)) {
            root.refreshNodes(new Set([owner.sourceId]));
            this.loadRouted("filtering");
          }
        }
      }
    }
    const storage = this.options.tableStateStorage;
    const projectId = this.graph?.projectId;
    if (!storage || !projectId) return;
    const kept = catalogResizableRemembered(patch);
    if (!Object.keys(kept).length || !this.remembersPanel(id)) return;
    const all = catalogStoredResizablePanels(storage, projectId);
    const record = this.currentRoot?.domInputs.get(id);
    const key = catalogLayoutStateKey(this.graph, id, record);
    all[key] = { ...all[key], ...kept };
    catalogStoreResizablePanels(storage, projectId, all);
  }
  /** A record is a Panel whose Group remembers its sizes. */
  private remembersPanel(id: string): boolean {
    const root = this.currentRoot;
    const record = root?.domInputs.get(id);
    if (!record || record.ruleId !== RESIZABLE_PANEL_TYPE || !record.parentId)
      return false;
    return root?.domInputs.get(record.parentId)?.props.rememberSizes === true;
  }
  /**
   * Gives the 「Remember sizes」 Panels drawn now what the browser kept — once a record, through the
   * rule runtime (its Handles · mirrors read the same runtime props). A state the session already
   * holds wins (a restore runs before any write).
   */
  private restoreResizablePanels(): void {
    const write = this.runtimePropsWriter;
    const projectId = this.graph?.projectId;
    const root = this.currentRoot;
    if (!write || !projectId || !root) return;
    const stored = catalogStoredResizablePanels(
      this.options.tableStateStorage,
      projectId,
    );
    if (!Object.keys(stored).length) return;
    for (const [id, record] of root.domInputs) {
      const kept = stored[catalogLayoutStateKey(this.graph, id, record)];
      if (!kept || this.restoredPanels.has(id)) continue;
      if (!this.remembersPanel(id)) continue;
      this.restoredPanels.add(id);
      // (A layout's Panel keeps its size across pages — what is held wins over what is stored.)
      const held = this.readScheduleRuntime?.(id);
      const missing = Object.entries(kept).filter(
        ([prop]) => held?.[prop] === undefined,
      );
      if (missing.length) write(id, Object.fromEntries(missing));
    }
  }
  /**
   * ADR-320 Decision 4 — what of a binding's view chain with a filter scope's items `added` the
   * collection's request cannot carry (`viewQueryLimits` — the endpoint's method and the keys its
   * own URL already has; every condition taken as applied). Undefined = nothing has to be
   * carried: the collection's rows are all here (its own rows · an endpoint with no query format ·
   * a Table reading every row · a chain `base` that already loads every row) and the chain runs
   * here whole.
   */
  private viewRequestLimits(
    collectionId: string | undefined,
    base: CatalogRowQuery,
    added: readonly (ViewCondition | ViewConditionGroup)[],
  ): SerializationWarning[] | undefined {
    const collection = collectionId
      ? this.collections.find((item) => item.id === collectionId)
      : undefined;
    const endpoint =
      collection && !collection.useMockData
        ? this.endpointFilling(collection)
        : undefined;
    const format = endpoint?.querySerialization;
    if (!collectionId || !endpoint || !format || format.kind === "none")
      return undefined;
    if (this.tables.collectionTablesReadWhole(collectionId)) return undefined;
    const schema = this.requestSchema(collectionId);
    const taken = endpointUrlKeys(endpoint);
    const authored = catalogCountlessViews(base.queries);
    if (
      authored.length &&
      serializeViewQueries(
        format,
        {
          queries: authored,
          schema,
          resolve: catalogRowQueryResolve(base),
          ...this.requestReferences(format),
          ...this.requestPeriods(collectionId),
        },
        endpoint.method,
        undefined,
        undefined,
        taken,
      ).load === "all"
    )
      return undefined;
    return viewQueryLimits(
      format,
      {
        queries: catalogTableStateQueries(
          authored.length ? authored : undefined,
          { where: added },
        )!,
        schema,
        ...this.requestReferences(format),
        ...this.requestPeriods(collectionId),
      },
      endpoint.method,
      taken,
    );
  }
  /** How a collection's rows are served (`CatalogTableRowService`). */
  /** ADR-342 §4.3 — a served hierarchy's slices with the children its server answered by parent. */
  private withServedChildren(
    collectionId: string,
    ownerId: string,
    asked: CatalogRowQuery,
    slices: CatalogRowSlices,
  ): CatalogRowSlices {
    return {
      ...slices,
      tree: {
        ...slices.tree!,
        served: this.childAnswersOf(
          collectionId,
          ownerId,
          catalogRowQueryKey(asked),
          this.tables.nodeParentField(ownerId) ?? "",
        ),
      },
    };
  }
  /** ADR-315 Phase 5 증분 5g — a server's groups: an open group's rows are its answers. */
  private withServedGroups(
    collectionId: string,
    ownerId: string | undefined,
    asked: CatalogRowQuery,
    slices: CatalogRowSlices,
  ): CatalogRowSlices {
    const queryKey = catalogRowQueryKey(asked);
    return {
      ...slices,
      groups: {
        ...slices.groups!,
        served: (path) =>
          ownerId === undefined
            ? undefined
            : this.groupAnswerOf(collectionId, ownerId, path, queryKey),
      },
    };
  }
  /** ADR-315 Phase 5 증분 5g — a server's pinned rows: their own request's answer. */
  private withServedPins(
    collectionId: string,
    ownerId: string,
    slices: CatalogRowSlices,
  ): CatalogRowSlices {
    return {
      ...slices,
      pins: {
        ...slices.pins!,
        rows: this.answerRows(
          collectionId,
          this.pinAnswers.get(pinAnswerKey(ownerId, slices.pins!))?.list,
        ),
      },
    };
  }
  private collectionRowService(
    collectionId: string | undefined,
  ): CatalogTableRowService {
    const collection = collectionId
      ? this.collections.find((item) => item.id === collectionId)
      : undefined;
    const endpoint =
      collection && !collection.useMockData
        ? this.endpointFilling(collection)
        : undefined;
    return {
      remote: !!endpoint,
      overLocalCap: !!collectionId && this.overLocalCap.has(collectionId),
      ...(endpoint?.responseMapping?.totalsPath ? { totalsPath: true } : {}),
      readsSortTemplate:
        !!endpoint && endpointReadsTemplate(endpoint, "sortDescriptor"),
      ...(endpoint?.querySerialization
        ? { format: endpoint.querySerialization }
        : {}),
      // (ADR-342 §4.4 — what the endpoint says of a hierarchy: the Cascader's level template, and
      //  that an item's key is unique across the whole of it.)
      ...(endpoint
        ? {
            hierarchy: {
              readsParentKeyTemplate: endpointReadsTemplate(
                endpoint,
                "parentKey",
              ),
              keysUnique: endpoint.responseMapping?.keysUnique === true,
            },
          }
        : {}),
    };
  }
  /** The record drawing `ownerId` on `recordId`'s chain (itself or an ancestor). */
  ownerRecord(recordId: string, ownerId: string): string | undefined {
    const root = this.currentRoot;
    for (
      let record = root?.domInputs.get(recordId);
      record;
      record = root!.domInputs.get(record.parentId)
    )
      if (
        record.sourceId === ownerId ||
        record.collapsedSourceIds?.includes(ownerId)
      )
        return record.id;
    return undefined;
  }
  /** The record the page's DOM starts at (its body node's record). */
  get pageRecord(): string | undefined {
    const pageId = this.pageId;
    const page = pageId ? this.graph?.getEntry(pageId) : undefined;
    const body = page?.kind === "page" ? page.children[0] : undefined;
    return body ? this.currentRoot?.recordsOfSource(body)[0] : undefined;
  }

  private openState(projectId: string): void {
    if (this.state) {
      this.state.switchProject(projectId);
      return;
    }
    this.state = createRuntimeState({
      projectId,
      ...(this.options.stateStorage !== undefined
        ? { storage: this.options.stateStorage }
        : {}),
    });
    // A value changed (a write, a page entry, a definition reset): its readers resolve again.
    this.state.subscribe((changed) => {
      const names = new Set<string>();
      for (const id of changed) {
        const name = this.state!.getDefinition(id)?.def.name;
        if (name) names.add(name);
        // (ADR-284 Phase 6 — a prop's value condition names its variable by id.)
        names.add(id);
      }
      if (!names.size || !this.currentRoot) return;
      const errors = this.currentRoot.refreshState(names);
      if (errors.length) console.error("[CatalogPreview] state:", ...errors);
      // ADR-284 Decision 6: a request reading a written variable (an endpoint's `{{ name }}`, a
      // view it carries) loads again — after a pause when a text condition reads it (typing).
      this.reloadForVariables(changed);
      this.reportState();
      this.changed();
    });
  }
  private reportScheduled = false;
  /** The variables' current values to the Builder (once per task — several writes, one report). */
  private reportState(): void {
    const report = this.options.reportState;
    const graph = this.graph;
    if (!report || !graph || !this.state || this.reportScheduled) return;
    this.reportScheduled = true;
    queueMicrotask(() => {
      this.reportScheduled = false;
      const values: Record<string, unknown> = {};
      for (const { def } of catalogRuntimeVariables(graph, this.variables)) {
        const read = this.readVariable({ variableId: def.id } as never);
        if (!read) continue;
        // (A RAC `Selection` as its keys — the message carries plain values.)
        values[def.id] =
          read.value instanceof Set ? [...read.value] : read.value;
      }
      report(values);
    });
  }
  /**
   * The requests a variable write changes load again (`loadRouted` — only a URL · body other than
   * the last load's). A text comparison (`contains` · `startsWith` · `endsWith`) reading a written
   * variable waits 300 ms (the newest text wins); any other write loads at once.
   */
  private reloadForVariables(changed: Iterable<string>): void {
    const ids = new Set(changed);
    const typing = this.collections.some((collection) => {
      const view = collection.id ? this.serverView(collection.id) : undefined;
      const visit = (item: {
        items?: readonly unknown[];
        op?: string;
        value?: unknown;
      }): boolean =>
        item.items
          ? item.items.some((child) => visit(child as typeof item))
          : [
              "contains",
              "startsWith",
              "endsWith",
              "notContains",
              "notStartsWith",
              "notEndsWith",
            ].includes(item.op ?? "") &&
            typeof item.value === "string" &&
            item.value.startsWith("!var.") &&
            ids.has(item.value.slice("!var.".length).split(".")[0]!);
      return !!view && view.query.queries.some((query) => visit(query.where));
    });
    clearTimeout(this.viewReloadTimer);
    // (Another query of the same collection: S2's `filtering` — the rows stay while it loads.)
    if (!typing) {
      this.loadRouted("filtering");
      return;
    }
    this.viewReloadTimer = setTimeout(() => this.loadRouted("filtering"), 300);
  }
  /** The runtime state's definitions: the document's variables and the project's. */
  private syncDefinitions(): void {
    const graph = this.graph;
    if (!this.state || !graph) return;
    this.state.setDefinitions({
      projectVariables: [],
      variables: catalogRuntimeVariables(graph, this.variables).map((entry) =>
        // ADR-294 Decision 7 — a component's input variable is the value its instance passes,
        // read at the record that draws the origin root (a rule's `!var` · Set state refused).
        isInputVariable(graph.getEntry(entry.def.id as never))
          ? {
              ...entry,
              derive: (scope) => {
                const root = this.currentRoot;
                const read =
                  root && scope.kind === "element"
                    ? resolveInputVariableAt(
                        graph,
                        entry.def.id,
                        scope.instanceKey,
                        root.domInputs,
                        this.pageId,
                        this.stateSource(),
                      )
                    : undefined;
                return read ? read.value : entry.def.defaultValue;
              },
            }
          : entry,
      ),
    });
  }

  private applyTheme(force: boolean): boolean {
    const state = this.options.theme?.(this.runtime!.graph);
    if (!state || (!force && state.key === this.themeKey)) return false;
    const changed = state.key !== this.themeKey;
    // (ADR-345 2c — install can throw (a set switch): the key is the installed theme's, so a
    //  failed install is tried again on the next read.)
    state.install();
    this.themeKey = state.key;
    this.colorMode = state.colorMode;
    this.options.applyTheme?.(state);
    return changed;
  }
  private shapeRoot:
    | {
        definitionId: string;
        revision: number;
        theme?: string;
        root: CatalogCompositionRoot;
      }
    | undefined;
  /**
   * The app's toast shape drawn (user 2026-11-01 — RAC `MyToastRegion`): a root in the shape
   * component's definition view, one per document revision · theme. `undefined` = S2's toast
   * (no shape chosen, or the component gone).
   */
  toastShapeRoot(): CatalogCompositionRoot | undefined {
    const graph = this.graph;
    const project = graph?.getEntry(graph.projectId);
    const definitionId =
      project?.kind === "project" ? project.toastShapeId : undefined;
    if (!graph || !this.runtime || !definitionId) return undefined;
    if (graph.getEntry(definitionId)?.kind !== "definition") return undefined;
    const known = this.shapeRoot;
    if (
      known &&
      known.definitionId === definitionId &&
      known.revision === graph.revision &&
      known.theme === this.themeKey
    )
      return known.root;
    const root = new CatalogCompositionRoot(
      this.runtime,
      this.options.engine(),
      this.options.viewport,
      undefined,
      undefined,
      undefined,
      this.options.locale,
      {
        ...this.options.root,
        breakpoint: this.breakpoint,
        definitionView: definitionId,
        state: this.stateSource(),
        ...(this.colorMode ? { colorMode: this.colorMode } : {}),
      },
    );
    this.shapeRoot = {
      definitionId,
      revision: graph.revision,
      theme: this.themeKey,
      root,
    };
    return root;
  }
  private createRoot(): CatalogCompositionRoot {
    this.restoreDue = true;
    return new CatalogCompositionRoot(
      this.runtime!,
      this.options.engine(),
      this.options.viewport,
      undefined,
      undefined,
      undefined,
      this.options.locale,
      {
        ...this.options.root,
        breakpoint: this.breakpoint,
        // ADR-307 후속 (F10): one route is shown — the other pages are shells until shown
        // (`fillShown`).
        ...(this.openingPage()
          ? { stagedLoad: { firstPage: this.openingPage() } }
          : {}),
        rows: Object.assign(
          (
            binding: Parameters<typeof catalogBoundRows>[0],
            kind: Parameters<typeof catalogBoundRows>[2],
            ownerId?: string,
            instancePath?: readonly string[],
            slices?: CatalogRowSlices,
          ) =>
            this.boundRows(
              binding,
              kind,
              ownerId,
              slices,
              ownerId && instancePath && this.calendarQuery
                ? `${instancePath.join("/")}::${ownerId}`
                : undefined,
            ),
          {
            pages: (listId: string, paginationId: string) => {
              let set = this.paginationsOf.get(listId);
              if (!set) this.paginationsOf.set(listId, (set = new Set()));
              set.add(paginationId);
              const info = this.pageOf(listId);
              return info
                ? { count: info.count, page: info.page, size: info.size }
                : undefined;
            },
            // (ADR-320 Phase 3 — a filter bar's chips: its scope's tree now, without a scoped
            //  Table's search — ADR-327 사용자 결정 2026-12-02, never a chip.)
            filterTree: (barId: string) =>
              this.tables.scopes.barTree(barId) ?? CATALOG_EMPTY_FILTER_TREE,
            tableColumns: (tableId: string, chooserId: string) => {
              let set = this.tables.columnChoosers.get(tableId);
              if (!set)
                this.tables.columnChoosers.set(tableId, (set = new Set()));
              set.add(chooserId);
              return this.tables.columnChoices(tableId)?.columns;
            },
          },
        ),
        // (A Table its server sorts keeps the server's order: its `sort` slice is not the rows'.)
        tableState: (tableId) =>
          this.serverSortedTables.has(tableId)
            ? withoutSort(this.tables.tableState(tableId))
            : this.tables.rowTableState(tableId),
        rowWindow: (owner) => this.rowWindowOf(owner),
        state: this.stateSource(),
        ...(this.colorMode ? { colorMode: this.colorMode } : {}),
      },
    );
  }
  /** The bound node of a row owner's identity (`instancePath::nodeId`). */
  private rowOwnerNode(owner: string): string {
    return owner.slice(owner.lastIndexOf("::") + 2);
  }
  /** A virtual-scrolled list's record rows (`CatalogRootOptions.rowWindow`); none = every row. */
  private rowWindowOf(owner: string): CatalogRowWindow | undefined {
    if (this.rowDisplayOf(this.rowOwnerNode(owner))?.mode !== "virtual")
      return undefined;
    const whole = this.rowWindows.get(owner) ?? {
      start: 0,
      limit: CATALOG_VIRTUAL_ROW_WINDOW,
    };
    const staged = this.stagedRowWindows.get(owner);
    return staged ? { ...staged, whole } : whole;
  }
  /**
   * ADR-315 Phase 3 — the rows of `nodeId` (a virtual-scrolled Table's bound node) are about to be
   * read again for another sort · search · filter: until the frame paints its window is the rows in
   * view (and `CATALOG_STAGED_ROW_MARGIN` on each side), and the rest of the window comes in after
   * the paint (`moveRowWindow` — the rows drawn first keep their records). The rows off screen are
   * most of a window (60 rows over 14 in view, live): resolving them before the paint is what a
   * keystroke waited for. A key typed before the paint stages again — the rest waits for that
   * frame. A window with no rows reported in view, or one the rows in view nearly fill, is left —
   * and one whose rows are all still at their places is not cut (`CatalogRowWindow.whole`).
   */
  private stageRowWindows(nodeId: string): void {
    for (const [owner, seen] of this.rowsSeen) {
      if (this.rowOwnerNode(owner) !== nodeId) continue;
      const window = this.rowWindows.get(owner) ?? {
        start: 0,
        limit: CATALOG_VIRTUAL_ROW_WINDOW,
      };
      const limit = seen.last - seen.first + 1 + 2 * CATALOG_STAGED_ROW_MARGIN;
      if (limit + CATALOG_ROW_WINDOW_STEP > window.limit) {
        this.stagedRowWindows.delete(owner);
        continue;
      }
      const turn = (this.stagedTurn += 1);
      this.stagedRowWindows.set(owner, {
        start: Math.max(0, seen.first - CATALOG_STAGED_ROW_MARGIN),
        limit,
        turn,
      });
      afterPaint(() => {
        if (this.stagedRowWindows.get(owner)?.turn !== turn) return;
        this.stagedRowWindows.delete(owner);
        const errors = this.currentRoot?.moveRowWindow(new Set([nodeId])) ?? [];
        if (errors.length) console.error("[CatalogPreview] rows:", ...errors);
      });
    }
  }
  /**
   * Rows `[first, last]` of a windowed owner are coming into view (its `Layout`'s — the overscan
   * included; a Table drawn without the `Virtualizer` gives them all): the window is centred on
   * them, and follows once they are `CATALOG_ROW_WINDOW_STEP` rows off its centre — a move brings
   * in that many rows, whatever the scroll speed (2026-11-19: a window three times the rows in view
   * moved a quarter of its spare rows at once, 40 ~ 60 rows — live at 4x a 167 ms frame every few
   * moves). It holds the rows in view and a step on each side, and only grows (a window
   * shrinking and growing with the rows in view would move for each). `ahead` more rows on each side
   * hold their cells wherever the window is — a cell has the focus, and PageUp · PageDown go to the
   * cell a page away (a row without cells has none to go to). The last report of a render
   * pass decides (a microtask — before the frame paints).
   */
  showRows(
    owner: string,
    first: number,
    last: number,
    total: number,
    ahead = 0,
  ): void {
    const asked = this.rowsAsked.has(owner);
    this.rowsAsked.set(owner, { first, last, total, ahead });
    this.rowsSeen.set(owner, { first, last });
    if (asked) return;
    queueMicrotask(() => {
      const rows = this.rowsAsked.get(owner);
      this.rowsAsked.delete(owner);
      if (!rows) return;
      // (A staged window — `stageRowWindows`: the rows in view inside it wait for the frame; rows
      //  outside it — the Table scrolled first — end the staging, and the window moves whole.)
      const staged = this.stagedRowWindows.get(owner);
      if (staged) {
        const start = Math.max(
          0,
          Math.min(staged.start, rows.total - staged.limit),
        );
        if (rows.first >= start && rows.last < start + staged.limit) return;
        this.stagedRowWindows.delete(owner);
      }
      const current = this.rowWindows.get(owner) ?? {
        start: 0,
        limit: CATALOG_VIRTUAL_ROW_WINDOW,
      };
      const inView = rows.last - rows.first + 1;
      const limit = Math.min(
        rows.total,
        Math.max(
          current.limit,
          inView + 2 * (CATALOG_ROW_WINDOW_STEP + rows.ahead),
        ),
      );
      const start = Math.max(
        0,
        Math.min(
          Math.round((rows.first + rows.last + 1) / 2 - limit / 2),
          rows.total - limit,
        ),
      );
      // (A staging just ended: the records are the staged rows — the window is read again even
      //  where it is.)
      if (!staged) {
        if (start === current.start && limit === current.limit) return;
        // (Less than a step off, the rows in view inside the window — at the data's ends the
        //  window cannot centre, so the rows are checked themselves.)
        if (
          limit === current.limit &&
          Math.abs(start - current.start) < CATALOG_ROW_WINDOW_STEP &&
          rows.first >= current.start &&
          rows.last < current.start + current.limit
        )
          return;
      }
      this.rowWindows.set(owner, { start, limit });
      const errors =
        this.currentRoot?.moveRowWindow(new Set([this.rowOwnerNode(owner)])) ??
        [];
      if (errors.length) console.error("[CatalogPreview] rows:", ...errors);
    });
  }
  /**
   * ADR-322 Phase 4 — a Cascader (and a level item with its own table) reads every row: its levels
   * are its rows' hierarchy, and a key's path needs the whole of it (no 「더 보기」 window).
   * ADR-323 — a Timeline too: an `ol` with no collection end to see (no RAC load-more item), its
   * window would stop at the first 100 rows (판독 F3).
   */
  private readsWholeRows(ownerId: string): boolean {
    const type = this.ownerTypeName(ownerId);
    return (
      type === "Cascader" ||
      type === "CascaderItem" ||
      type === "Timeline" ||
      type === "EventCalendar"
    );
  }
  /**
   * ADR-322 Phase 6 — a Cascader's levels read one by one (`keysUnique` on a `{{ parentKey }}`
   * endpoint): the first answer is the top level. Not a Timeline's — it draws every row it got, a
   * row with a `parentId` among them (ADR-323 Phase 2 수리 검증).
   */
  private readsLevelRows(ownerId: string): boolean {
    const type = this.ownerTypeName(ownerId);
    return type === "Cascader" || type === "CascaderItem";
  }
  private ownerTypeName(ownerId: string): string | undefined {
    const graph = this.graph;
    const entry = graph?.getEntry(ownerId as never);
    if (!graph || entry?.kind !== "node") return undefined;
    return definitionTypeName(graph, (entry as NodeEntry).definitionId);
  }
  /** ADR-310 Phase 7 — a list node's row display (its document `rowDisplay`). */
  private rowDisplayOf(ownerId: string): CatalogRowDisplay | undefined {
    const entry = this.graph?.getEntry(ownerId as never);
    return entry?.kind === "node" ? entry.rowDisplay : undefined;
  }
  /** A paged list's query unit (created at page 1). */
  private pageUnit(collectionId: string, ownerId: string): CatalogPageUnit {
    const key = displayWindowKey(collectionId, ownerId);
    let unit = this.pageUnits.get(key);
    if (!unit) this.pageUnits.set(key, (unit = { page: 1, cursors: [] }));
    return unit;
  }
  /** A collection that loads from its endpoint (not its mock rows) — its pages are requests. */
  private remotePages(collectionId: string): boolean {
    const collection = this.collections.find(
      (item) => item.id === collectionId,
    );
    return (
      !!collection &&
      !collection.useMockData &&
      !!this.endpointFilling(collection) &&
      // (ADR-315 Phase 5 증분 5g — a Table reading every row pages the whole rows here: a group
      //  · a total over one server page is not the data's.)
      !this.tables.collectionTablesReadWhole(collectionId)
    );
  }
  /** A paged list's rows: its page of the collection (local), or its unit's loaded page (remote). */
  private pageRows(
    binding: Parameters<typeof catalogBoundRows>[0],
    kind: Parameters<typeof catalogBoundRows>[2],
    ownerId: string,
    display: CatalogRowDisplay,
    slices?: CatalogRowSlices,
  ) {
    const id = dataCollectionIdOf(binding.collectionId);
    const unit = this.pageUnit(binding.collectionId, ownerId);
    const size = unit.size ?? catalogRowDisplaySize(display);
    if (this.remotePages(id)) {
      if (!unit.list) {
        if (!unit.request)
          void this.loadPageUnit(binding.collectionId, ownerId, unit.page);
        return Object.assign([] as CatalogBoundRow[], {
          loadingState: "loading" as const,
        }) as CatalogBoundRows;
      }
      const rows = catalogBoundRows(
        binding,
        this.itemSources(new Map([[id, unit.list]])),
        kind,
        size,
        0,
        slices,
      );
      return rows
        ? Object.assign(rows, {
            loadingState: unit.request
              ? ("loading" as const)
              : ("idle" as const),
          })
        : rows;
    }
    // (A sort · a filter — another query — starts the list over at page 1; its Paginations follow.)
    const query = JSON.stringify(binding.query ?? null);
    if (unit.query !== undefined && unit.query !== query && unit.page !== 1) {
      unit.page = 1;
      queueMicrotask(() => this.showPage(binding.collectionId, ownerId));
    }
    unit.query = query;
    const rows = catalogBoundRows(
      binding,
      this.itemSources(),
      kind,
      unit.page * size,
      (unit.page - 1) * size,
      slices,
    );
    if (rows) {
      const total = rows.total ?? (unit.page - 1) * size + rows.length;
      // (ADR-335 — its count changed: a Pagination that read it before the list did (above the
      //  list in the page) · a data edit — its Paginations resolve again, after this read.)
      const paginations = this.paginationsOf.get(ownerId);
      if (unit.total !== total && paginations?.size)
        queueMicrotask(() => {
          const errors = this.currentRoot?.refreshNodes(new Set(paginations));
          if (errors?.length)
            console.error("[CatalogPreview] page:", ...errors);
        });
      unit.total = total;
    }
    return rows ? Object.assign(rows, { loadingState: "idle" as const }) : rows;
  }
  /**
   * ADR-310 Phase 7 — a paged list's page, the page count (absent = unknown: a remote endpoint
   * that reads no `{{ page }}` steps back and forth by its cursor) and the steps it allows.
   * Undefined = not a paged list.
   */
  pageOf(listId: string):
    | {
        page: number;
        count?: number;
        /** Rows a page — the viewer's pick, else the document's. */
        size: number;
        canPrevious: boolean;
        canNext: boolean;
      }
    | undefined {
    const entry = this.graph?.getEntry(listId as never);
    if (entry?.kind !== "node" || entry.rowDisplay?.mode !== "pages")
      return undefined;
    const binding = entry.binding;
    if (!binding) return undefined;
    const id = dataCollectionIdOf(binding.collectionId);
    const unit = this.pageUnit(binding.collectionId, listId);
    const size = unit.size ?? catalogRowDisplaySize(entry.rowDisplay);
    const remote = this.remotePages(id);
    const numbered =
      !remote || endpointReadsTemplate(this.queryEndpoint(id), "page");
    const count =
      numbered && unit.total !== undefined
        ? Math.max(1, Math.ceil(unit.total / size))
        : undefined;
    return {
      page: unit.page,
      ...(count !== undefined ? { count } : {}),
      size,
      canPrevious: unit.page > 1,
      canNext:
        count !== undefined
          ? unit.page < count
          : unit.cursors[unit.page] !== undefined,
    };
  }
  /** ADR-310 Phase 7 — show a paged list's page (a number, or the one before · after). */
  async goToPage(
    listId: string,
    to: number | "previous" | "next",
  ): Promise<void> {
    const info = this.pageOf(listId);
    const entry = this.graph?.getEntry(listId as never);
    const binding = entry?.kind === "node" ? entry.binding : undefined;
    if (!info || !binding) return;
    const page =
      to === "previous" ? info.page - 1 : to === "next" ? info.page + 1 : to;
    if (
      page < 1 ||
      page === info.page ||
      (info.count !== undefined ? page > info.count : page > info.page + 1)
    )
      return;
    const unit = this.pageUnit(binding.collectionId, listId);
    const id = dataCollectionIdOf(binding.collectionId);
    if (this.remotePages(id))
      await this.loadPageUnit(binding.collectionId, listId, page);
    else {
      unit.page = page;
      this.showPage(binding.collectionId, listId);
    }
  }
  /**
   * 2026-11-19 — a Pagination's 「Rows per page」 Select: the viewer's page size for a paged list (the
   * document's `rowDisplay.size` stays) — the list starts over at page 1.
   */
  async setPageSize(listId: string, size: number): Promise<void> {
    const entry = this.graph?.getEntry(listId as never);
    const binding = entry?.kind === "node" ? entry.binding : undefined;
    if (
      !binding ||
      entry?.kind !== "node" ||
      entry.rowDisplay?.mode !== "pages"
    )
      return;
    if (!Number.isInteger(size) || size < 1) return;
    const unit = this.pageUnit(binding.collectionId, listId);
    if ((unit.size ?? catalogRowDisplaySize(entry.rowDisplay)) === size) return;
    unit.size = size;
    unit.page = 1;
    unit.cursors = [];
    const id = dataCollectionIdOf(binding.collectionId);
    if (this.remotePages(id))
      await this.loadPageUnit(binding.collectionId, listId, 1);
    else this.showPage(binding.collectionId, listId);
  }
  /** One page of a remote collection for a paged list (its own request — Decision 12). */
  private async loadPageUnit(
    collectionId: string,
    listId: string,
    page: number,
  ): Promise<void> {
    const id = dataCollectionIdOf(collectionId);
    const unit = this.pageUnit(collectionId, listId);
    const entry = this.graph?.getEntry(listId as never);
    const size =
      unit.size ??
      catalogRowDisplaySize(
        entry?.kind === "node" ? entry.rowDisplay : undefined,
      );
    unit.request?.abort();
    const controller = new AbortController();
    unit.request = controller;
    const endpoint = this.queryEndpoint(id);
    const numbered = endpointReadsTemplate(endpoint, "page");
    const cursor = numbered ? undefined : unit.cursors[page - 1];
    // (ADR-342 Decision 6 — `pageBase`: a template's `{{ page }}` counts from the endpoint's first
    //  page number — 0 for Spring `Pageable` — the unit's own page stays 1-based.)
    const resolve = this.endpointTemplateFor(id, cursor, {
      page: page - 1 + (endpoint.querySerialization?.pageBase ?? 1),
      pageSize: size,
    });
    // (ADR-325 — the page's request: its own result in the collection's store, its own list.)
    const requestKey: RequestKey =
      endpointRequestKey(endpoint, resolve, cursor) ??
      `${endpoint.id}\u0000${page}`;
    const at = this.startRequest();
    try {
      await Promise.allSettled([...this.pendingSubmits]);
      const answer = await loadCollectionEndpoint(
        endpoint,
        controller.signal,
        resolve,
        cursor,
      );
      if (unit.request !== controller) return;
      const intake = intakeQueryItems(
        answer.items,
        this.collections.find((item) => item.id === id),
      );
      const items = (Array.isArray(intake) ? intake : [intake]).filter(
        (item): item is Record<string, unknown> =>
          !!item && typeof item === "object",
      );
      const store = this.storeOf(id);
      const dataKey = this.dataKeyOf(id);
      store.accept(requestKey, items, {
        at,
        keyOf: (row) => {
          const key = dataKey(row);
          return key === undefined ? undefined : String(key);
        },
        keyless: "answer",
      });
      const listKey: ListKey = `unit\u0000${listId}\u0000${requestKey}`;
      if (unit.list && unit.list !== listKey)
        this.dropStoreList(collectionId, unit.list);
      store.startList(listKey, requestKey);
      unit.list = listKey;
      unit.page = page;
      if (answer.total !== undefined) unit.total = answer.total;
      unit.cursors[page] = answer.cursor;
    } catch (error) {
      if (unit.request !== controller) return;
      console.warn(`[CatalogPreview] ${id} page ${page}:`, error);
    } finally {
      this.endRequest(at);
      if (unit.request === controller) unit.request = undefined;
    }
    this.showPage(collectionId, listId);
  }
  /** A page change shows: the list's rows and its Paginations' numbers resolve again. */
  private showPage(collectionId: string, listId: string): void {
    const errors = [
      ...(this.currentRoot?.refreshRows(new Set([collectionId])) ?? []),
      ...(this.currentRoot?.refreshNodes(
        new Set(this.paginationsOf.get(listId) ?? []),
      ) ?? []),
    ];
    if (errors.length) console.error("[CatalogPreview] page:", ...errors);
    this.changed();
  }
  /** A reload · sort · filter starts a collection's paged lists over at page 1. */
  private resetPages(collectionId: string): void {
    const prefix = displayWindowKey(collectionId, "");
    for (const [key, unit] of this.pageUnits) {
      if (!key.startsWith(prefix)) continue;
      const listId = key.slice(prefix.length);
      unit.page = 1;
      unit.cursors = [];
      // (A reload is a remote collection's: a local list's sort · filter resets in `pageRows`.)
      const id = dataCollectionIdOf(collectionId);
      if (this.remotePages(id))
        void this.loadPageUnit(`data:collection:${id}`, listId, 1);
    }
  }

  /** What `{{ }}` reads in the Preview: project variables, runtime values, route params. */
  private stateSource(): CatalogStateSource {
    return {
      projectVariables: () => this.variables,
      read: (variableId, scope) => this.readState(variableId, scope),
      params: () => this.params,
      // ADR-343 — the one reference instant of the session's date reads.
      now: () => this.clockNow,
      // ADR-324 — `{{ changes.<id> }}` · `!var.changes:<id>` (the save bar).
      changes: (collectionId) => this.saver.changes(collectionId),
    };
  }
  private changed(): void {
    // (A root built · a page filled: its 「Remember state」 Tables take what the browser kept.)
    if (this.restoreDue) {
      this.restoreDue = false;
      if (this.options.tableStateStorage) {
        this.tablesIfReady?.restoreTableStates();
        this.restoreResizablePanels();
      }
      this.tablesIfReady?.startTableSearches();
    }
    this.tablesIfReady?.syncColumnChoosers();
    this.version += 1;
    for (const listener of [...this.listeners]) listener();
  }
}

/** ADR-325 — a list the server answered for a view (`overlayRows`' `served` — inserts judged by it). */
interface CatalogServedList {
  readonly listKey: ListKey;
  /** The view's key — the shown rows are remembered by it. */
  readonly key: string;
  readonly admit: (row: Readonly<Record<string, unknown>>) => boolean;
}

/** A view of a collection in its endpoint's query format (`splitViews`). */
interface CatalogSplitView {
  query: CatalogRowQuery;
  serialized: SerializedViewQuery;
  nodeId: string;
  /** ADR-342 §4.3 — the parent field of the hierarchy whose top level it asks. */
  tree?: { field: string };
  schedule?: boolean;
  chart?: boolean;
  others?: boolean;
}
type CatalogViewExtra = Parameters<typeof loadCollectionEndpoint>[4];
/** ADR-343 — a view of a repeated row waiting to be asked with its sibling rows' (`startRowBatches`). */
interface RowBatchMember {
  key: string;
  view: CatalogSplitView;
  requestKey: RequestKey;
  extra: CatalogViewExtra;
  resolve: ReturnType<CatalogPreviewSession["endpointTemplateFor"]>;
  entry: CatalogViewList | undefined;
  batch: CatalogRowBatch;
}

/** ADR-325 Decision 6 — a view's own request and list (`syncViewLists`). */
interface CatalogViewList {
  /** The view's key (`bindingViews`). */
  key: string;
  /** ADR-342 §4.3 — the hierarchy whose top level it holds (none = a plain view's rows). */
  tree?: string;
  requestKey: RequestKey;
  query: CatalogRowQuery;
  mode: "rows" | "aggregate";
  warnings: number;
  controller: AbortController;
  listKey?: ListKey;
  cursor?: string;
  total?: number;
  count?: number;
  /** ADR-342 §4.3 — the totals row its first page's response carried (`totalsPath`). */
  totals?: Readonly<Record<string, unknown>>;
  /** Its next page is in flight (`loadMoreView`). */
  loadingMore?: boolean;
  /** The cursors its next pages were answered for — one named again is the server going round. */
  visited?: Set<string>;
  /** Its 「더 보기」 stopped (`pagingStopped` — warned once). */
  stopped?: boolean;
  /** Its first request failed (the list shows the error, not a load). */
  failed?: boolean;
  /**
   * ADR-327 Decision 9 — a Chart reads it: every page was asked for (`whole`), and whether that
   * was refused (past the cap · not going on). A refusal is the Charts' — the list keeps its first
   * page for its other readers (사용자 결정 2).
   */
  whole?: boolean;
  chartRefused?: "refused" | "failed";
  /** Its pages are being read for a Chart — the rows so far are not its query's whole. */
  completing?: boolean;
}

/** What a view asked again still says of its last answer (`syncViewLists` clears it when somebody waits). */
const keptFailure = (
  entry: CatalogViewList | undefined,
): Pick<CatalogViewList, "failed" | "chartRefused"> => ({
  ...(entry?.failed ? { failed: true } : {}),
  ...(entry?.chartRefused ? { chartRefused: entry.chartRefused } : {}),
});

/** ADR-327 — what a Chart's rows are short of (`chartRowsNotice`). */
type CatalogChartNotice = "refused" | "failed" | "loading" | "incomplete";

/** ADR-325 — a page a collection's own load brought (`loadPage`). */
interface CatalogLoadedPage {
  items: Record<string, unknown>[];
  /** The request carried no view (its rows are the endpoint's whole query). */
  viewless?: boolean;
  /** The request asked for part of the rows — its total counts those, not every row. */
  narrowed?: boolean;
  selectedKeys?: string[] | "all";
  /** The request's sequence (when it started). */
  at: number;
  requestKey: RequestKey;
  cursor?: string;
  total?: number;
}

/** ADR-310 Phase 7 — a paged list's query unit (Decision 12). */
interface CatalogPageUnit {
  page: number;
  /**
   * A remote page's list in the collection's store (ADR-325 — absent = not loaded; a local list's
   * pages are the collection's).
   */
  list?: ListKey;
  /** The rows in all (the collection's, or the endpoint's `totalPath`) — the page count. */
  total?: number;
  /** A cursor-only endpoint's cursor of each page (`cursors[n]` loads page n + 1). */
  cursors: (string | undefined)[];
  request?: AbortController;
  /** The query the page was of (a local list's sort · filter — another one starts at page 1). */
  query?: string;
  /** The viewer's rows per page (a Pagination's 「Rows per page」 Select) over the document's. */
  size?: number;
}

/** A display window's key: the collection (without its prefix) and the bound node. */
/**
 * A virtual-scrolled Table's record rows (2026-11-19): the rows around the ones shown. The rest are
 * keyed Rows without content until the window reaches them.
 */
export const CATALOG_VIRTUAL_ROW_WINDOW = 60;
/**
 * The rows a window move brings in (`CatalogPreviewSession.showRows`). A move costs about the same
 * whatever it brings (RAC draws the rows in view again for a changed collection, the Table's own
 * records are resolved again — live 9 ms at 1x for 1,000 rows) plus each row's records (0.45 ms):
 * 6 rows a move took 9.5 ms a frame of a fast scroll where 16 ~ 20 take 6.
 */
export const CATALOG_ROW_WINDOW_STEP = 16;
/**
 * ADR-315 Phase 3 — the rows a staged window holds on each side of the rows in view
 * (`CatalogPreviewSession.stageRowWindows`): the rows a frame's scroll would bring in before the
 * rest of the window arrives (it arrives after one paint).
 */
export const CATALOG_STAGED_ROW_MARGIN = 2;
/** Runs `run` once the frame under way painted (a task after its animation frame). */
function afterPaint(run: () => void): void {
  if (typeof requestAnimationFrame === "function")
    requestAnimationFrame(() => setTimeout(run, 0));
  else setTimeout(run, 0);
}
function displayWindowKey(collectionId: string, ownerId: string): string {
  return `${dataCollectionIdOf(collectionId)}\u0001${ownerId}`;
}
