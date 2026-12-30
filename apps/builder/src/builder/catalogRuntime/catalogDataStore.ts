/**
 * ADR-286 — the data definitions (collections · API endpoints · project variables) are catalog
 * document entries. The data store (`useDataStore`) is their projection in the shapes its 30-odd
 * readers already take (`DataTable` · `ApiEndpoint` · `Variable`, the same Map keys), and its
 * writes go through one document command (`setDataEntries`): one history step, one save, the
 * project file's document. API results (`runtimeData`) are not the document — they stay the
 * store's (ADR-218 cache), merged into the projected tables.
 */
import { jsonClone } from "../utils/jsonClone";
import type {
  ApiServerEntry,
  CatalogDataField,
  DataApiServerId,
  CollectionEntry,
  DataCollectionId,
  DataEndpointId,
  DataEntry,
  EndpointEntry,
  NodeId,
  PageEntry,
  ProjectEntry,
  ProjectVariableEntry,
  ProjectVariableId,
} from "../../../../../packages/shared/src/catalog/document/types";
import {
  composeOver,
  type CatalogCommand,
} from "../../../../../packages/shared/src/catalog/commands/compose";
import { setDataEntries } from "../../../../../packages/shared/src/catalog/commands/data";
import { isPageField } from "../../../../../packages/shared/src/collections/pageField";
import {
  isPagesSystemCollection,
  PAGES_SYSTEM_COLLECTION_ID,
  pagesSystemEntry,
  pagesSystemStoredRows,
  type PagesPageEdit,
} from "../../../../../packages/shared/src/catalog/document/pagesSystem";
import { updatePage } from "../../../../../packages/shared/src/catalog/commands/project";
import { catalogPageRouteEdit, catalogParentPageOptions } from "./pageSettings";
import { CatalogValidationError } from "../../../../../packages/shared/src/catalog/document/validation";
import { renameVariable } from "../../../../../packages/shared/src/catalog/commands/variables";
import type {
  ApiEndpoint,
  ApiServer,
  DataTable,
  Variable,
} from "../../types/builder/data.types";
import { useDataStore } from "../stores/data";
import {
  setDataDefinitionSink,
  type DataChangeHistoryPayload,
} from "../stores/utils/dataChange";
import { catalogBindingRef } from "./dataBinding";
import { catalogBindingCommand } from "./dataBindingCommand";
import { catalogDocumentVariableNames } from "./dataVariables";
import type { CatalogWorkspace } from "./workspace";

import {
  API_SERVER,
  catalogCollectionTables,
  catalogDataProjectId,
  COLLECTION,
  ENDPOINT,
  entriesOf,
  rawId,
  VARIABLE,
  type Reader,
} from "./catalogDataRead";

export {
  catalogCollectionTables,
  catalogDataProjectId,
  catalogProjectVariableDefs,
  fromCollectionEntry,
} from "./catalogDataRead";

// ── document entry ⇄ store shape ────────────────────────────────────────────

export function toCollectionEntry(
  table: DataTable,
  /** ADR-337 — the document, for the Pages system collection's write-back. */
  reader?: Reader,
): CollectionEntry {
  if (table.system === "pages" && reader) return toPagesEntry(table, reader);
  return jsonClone({
    kind: "collection" as const,
    id: `${COLLECTION}${table.id}` as DataCollectionId,
    name: table.name,
    ...(table.description !== undefined
      ? { description: table.description }
      : {}),
    schema: table.schema as unknown as CatalogDataField[],
    mockData: table.mockData,
    useMockData: table.useMockData,
    ...(table.keyField !== undefined ? { keyField: table.keyField } : {}),
    ...(table.titleField !== undefined ? { titleField: table.titleField } : {}),
    ...(table.periods?.length ? { periods: table.periods } : {}),
    ...(table.actions?.length ? { actions: [...table.actions] } : {}),
    ...(table.executionPolicy
      ? { executionPolicy: table.executionPolicy }
      : {}),
    ...(table.save ? { save: table.save } : {}),
  });
}

/**
 * ADR-337 — the Pages system collection's table back to its entry: its user columns and their
 * values by page id (`pagesSystemStoredRows` — a row added or removed, a page value changed is
 * refused here with the rule's code; the document check refuses what slips past). A project without
 * the entry gets it in this step (Decision 1).
 */
function toPagesEntry(table: DataTable, reader: Reader): CollectionEntry {
  return toPagesWrite(table, reader).entry;
}

/**
 * The Pages table's write: its entry and the page edits its rows carry (a name · route · parent
 * cell is the page's own value — the step runs `updatePage` for it, Phase 4).
 */
function toPagesWrite(
  table: DataTable,
  reader: Reader,
): { entry: CollectionEntry; pageEdits: readonly PagesPageEdit[] } {
  const current = reader.getEntry(PAGES_SYSTEM_COLLECTION_ID);
  const base = isPagesSystemCollection(current) ? current : pagesSystemEntry();
  const entry = jsonClone<CollectionEntry>({
    ...base,
    ...(table.description !== undefined
      ? { description: table.description }
      : {}),
    schema: table.schema as unknown as CatalogDataField[],
  });
  const stored = pagesSystemStoredRows(reader, entry, table.mockData);
  if ("refused" in stored)
    throw new CatalogValidationError(stored.refused.code, stored.refused.at);
  return {
    entry: jsonClone({ ...entry, mockData: stored.rows }),
    pageEdits: stored.pageEdits,
  };
}

/**
 * The page commands a write's Pages table carries (none when it has no Pages table). A cell goes
 * through the rules the page's own editors use (판독 Phase 4 HIGH-1 — one judge, not a second):
 * the route Page Settings' (`catalogPageRouteEdit` — `/`, letters · digits · hyphens · `:param`,
 * single slashes, free, Home `/`), the name the Navigator's rename (trimmed, not empty), the parent
 * Page Settings' choices (`catalogParentPageOptions` — not itself · a descendant · Home, depth 5).
 */
function pagesEditCommands(
  tables: readonly DataTable[],
  reader: Reader,
): CatalogCommand[] {
  const table = tables.find((t) => t.system === "pages");
  if (!table) return [];
  const edits = toPagesWrite(table, reader).pageEdits;
  if (!edits.length) return [];
  const project = reader.getEntry(reader.projectId) as ProjectEntry;
  const pages = project.pageIds.flatMap((id) => {
    const page = reader.getEntry(id) as PageEntry | undefined;
    return page?.kind === "page" ? [page] : [];
  });
  const commands: CatalogCommand[] = [];
  for (const { pageId, fields } of edits) {
    const at = `${pageId}`;
    if (fields.route !== undefined) {
      const edit = catalogPageRouteEdit(pages, pageId, fields.route);
      if ("refused" in edit)
        throw new CatalogValidationError(edit.refused, `${at}.route`);
      commands.push(edit.command);
    }
    if (fields.name !== undefined) {
      const name = fields.name.trim();
      if (!name)
        throw new CatalogValidationError("PAGE_FIELD_REQUIRED", `${at}.name`);
      commands.push(updatePage({ id: pageId, fields: { name } }));
    }
    if ("parentId" in fields) {
      const parent = fields.parentId;
      if (
        parent !== undefined &&
        !catalogParentPageOptions(pages, pageId).some(
          (option) => option.page.id === parent,
        )
      )
        throw new CatalogValidationError(
          "PAGE_PARENT_NOT_ALLOWED",
          `${at}.parentId`,
        );
      commands.push(updatePage({ id: pageId, fields: { parentId: parent } }));
    }
  }
  return commands;
}

export function toEndpointEntry(endpoint: ApiEndpoint): EndpointEntry {
  const {
    id,
    project_id: _project,
    created_at: _created,
    updated_at: _updated,
    targetCollection: _name,
    targetCollectionId,
    server: _server,
    serverId,
    ...definition
  } = endpoint;
  return jsonClone({
    ...definition,
    kind: "endpoint" as const,
    id: `${ENDPOINT}${id}` as DataEndpointId,
    serverId: `${API_SERVER}${serverId}` as DataApiServerId,
    headers: definition.headers ?? [],
    queryParams: definition.queryParams ?? [],
    bodyType: definition.bodyType ?? "none",
    responseMapping: definition.responseMapping ?? { dataPath: "" },
    executionMode: definition.executionMode ?? "client",
    ...(targetCollectionId
      ? {
          targetCollectionId:
            `${COLLECTION}${rawId(targetCollectionId, COLLECTION)}` as DataCollectionId,
        }
      : {}),
  }) as unknown as EndpointEntry;
}

export const toApiServerEntry = (server: ApiServer): ApiServerEntry => ({
  kind: "apiServer",
  id: `${API_SERVER}${server.id}`,
  name: server.name,
  key: server.key,
  baseUrl: server.baseUrl,
  credentials: server.credentials,
});

const serverCache = new WeakMap<ApiServerEntry, ApiServer>();
export function fromApiServerEntry(entry: ApiServerEntry): ApiServer {
  const cached = serverCache.get(entry);
  if (cached) return cached;
  const { kind: _kind, id, ...definition } = entry;
  const server: ApiServer = { ...definition, id: rawId(id, API_SERVER) };
  serverCache.set(entry, server);
  return server;
}

export function toProjectVariableEntry(
  variable: Variable,
): ProjectVariableEntry {
  return jsonClone<ProjectVariableEntry>({
    kind: "projectVariable" as const,
    id: `${VARIABLE}${variable.id}` as ProjectVariableId,
    name: variable.name,
    valueType: variable.type,
    ...(variable.defaultValue !== undefined
      ? { defaultValue: variable.defaultValue }
      : {}),
    persist: variable.persist ?? false,
    ...(variable.validation
      ? { validation: variable.validation as Record<string, unknown> }
      : {}),
  });
}

const endpointCache = new WeakMap<
  EndpointEntry,
  {
    projectId: string;
    target: string | undefined;
    server: ApiServer;
    endpoint: ApiEndpoint;
  }
>();
export function fromEndpointEntry(
  entry: EndpointEntry,
  projectId: string,
  server: ApiServer,
  targetName?: string,
): ApiEndpoint {
  const cached = endpointCache.get(entry);
  if (
    cached &&
    cached.projectId === projectId &&
    cached.target === targetName &&
    cached.server === server
  )
    return cached.endpoint;
  const {
    kind: _kind,
    id,
    targetCollectionId,
    serverId: _server,
    ...definition
  } = entry;
  const endpoint = {
    ...(definition as unknown as Omit<
      ApiEndpoint,
      "id" | "project_id" | "server" | "serverId"
    >),
    id: rawId(id, ENDPOINT),
    project_id: projectId,
    serverId: server.id,
    server,
    ...(targetCollectionId
      ? {
          targetCollectionId: rawId(targetCollectionId, COLLECTION),
          ...(targetName ? { targetCollection: targetName } : {}),
        }
      : {}),
  } as ApiEndpoint;
  endpointCache.set(entry, {
    projectId,
    target: targetName,
    server,
    endpoint,
  });
  return endpoint;
}

const variableCache = new WeakMap<
  ProjectVariableEntry,
  { projectId: string; variable: Variable }
>();
export function fromProjectVariableEntry(
  entry: ProjectVariableEntry,
  projectId: string,
): Variable {
  const cached = variableCache.get(entry);
  if (cached && cached.projectId === projectId) return cached.variable;
  const variable: Variable = {
    id: rawId(entry.id, VARIABLE),
    name: entry.name,
    project_id: projectId,
    type: entry.valueType,
    ...(entry.defaultValue !== undefined
      ? { defaultValue: entry.defaultValue }
      : {}),
    persist: entry.persist,
    scope: "global",
    owner: { kind: "project" },
    ...(entry.validation
      ? { validation: entry.validation as Variable["validation"] }
      : {}),
  };
  variableCache.set(entry, { projectId, variable });
  return variable;
}

// ── readers over the document ───────────────────────────────────────────────

export function catalogApiEndpoints(reader: Reader): ApiEndpoint[] {
  const projectId = catalogDataProjectId(reader);
  return entriesOf(reader, "endpoint").flatMap((entry) => {
    // (The document check holds the reference: a server is there.)
    const server = reader.getEntry(entry.serverId) as
      ApiServerEntry | undefined;
    if (!server) return [];
    const target = entry.targetCollectionId
      ? (reader.getEntry(entry.targetCollectionId) as
          CollectionEntry | undefined)
      : undefined;
    return [
      fromEndpointEntry(
        entry,
        projectId,
        fromApiServerEntry(server),
        target?.name,
      ),
    ];
  });
}

export const catalogApiServers = (reader: Reader): ApiServer[] =>
  entriesOf(reader, "apiServer").map(fromApiServerEntry);

export function catalogProjectVariables(reader: Reader): Variable[] {
  const projectId = catalogDataProjectId(reader);
  return entriesOf(reader, "projectVariable").map((entry) =>
    fromProjectVariableEntry(entry, projectId),
  );
}

// ── the store as a projection ───────────────────────────────────────────────

/** Brings the store's three maps to the document (unchanged entries keep their objects). */
export function projectCatalogData(reader: Reader): void {
  const state = useDataStore.getState();
  const collections = new Map<string, DataTable>();
  for (const table of catalogCollectionTables(reader, state.runtimeRows, {
    virtualPages: true,
  }))
    collections.set(table.id, table);
  const apiEndpoints = new Map<string, ApiEndpoint>();
  for (const endpoint of catalogApiEndpoints(reader))
    apiEndpoints.set(endpoint.name, endpoint);
  const apiServers = new Map<string, ApiServer>();
  for (const server of catalogApiServers(reader))
    apiServers.set(server.key, server);
  const variables = new Map<string, Variable>();
  for (const variable of catalogProjectVariables(reader))
    variables.set(variable.name, variable);
  const same = <V>(a: ReadonlyMap<string, V>, b: ReadonlyMap<string, V>) =>
    a.size === b.size && [...a].every(([key, value]) => b.get(key) === value);
  const patch: Record<string, unknown> = {};
  if (!same(collections, state.collections)) patch.collections = collections;
  if (!same(apiEndpoints, state.apiEndpoints))
    patch.apiEndpoints = apiEndpoints;
  if (!same(apiServers, state.apiServers)) patch.apiServers = apiServers;
  if (!same(variables, state.variables)) patch.variables = variables;
  const projectId = catalogDataProjectId(reader);
  if (state.currentProjectId !== projectId) patch.currentProjectId = projectId;
  if (!state.isInitialized) patch.isInitialized = true;
  if (Object.keys(patch).length) useDataStore.setState(patch);
}

/** Whether a step's changed · removed ids touch the data entries or the project's lists. */
function touchesData(ids: Iterable<string>, projectId: string): boolean {
  for (const id of ids)
    if (id.startsWith("data:") || id === projectId) return true;
  return false;
}

/**
 * Binds the data store to the open workspace: the store projects the document (now and after
 * every step — edits, undo, redo), and its writes become document commands. Returns the unbind.
 */
export function bindCatalogDataStore(
  workspace: CatalogWorkspace,
  label: (payload: DataChangeHistoryPayload) => string = (payload) =>
    payload.change.label ?? "Edit data",
): () => void {
  const graph = () => workspace.runtime.graph;
  const nodeOf = (elementId: string) => {
    const target = workspace.positionOfRecord(elementId)?.target;
    if (target && target.kind !== "node") return undefined;
    const entry = graph().getEntry(target?.id ?? elementId);
    return entry?.kind === "node" ? entry : undefined;
  };
  projectCatalogData(graph());
  const unsubscribe = workspace.runtime.subscribeSteps(({ result }) => {
    const ids = [...result.changedIds, ...result.removedIds];
    if (
      touchesData(ids, graph().projectId) ||
      // (ADR-337 — the Pages table's rows are the pages': a page edit projects it again. Review
      //  Round 3 h1: a rename left the store's table stale and the next user-column edit was
      //  refused as a page value change.)
      ids.some((id) => id.startsWith("project:page:"))
    )
      projectCatalogData(graph());
  });
  setDataDefinitionSink({
    hasElement: (elementId) => nodeOf(elementId) !== undefined,
    readBinding: (elementId) => {
      const node = nodeOf(elementId);
      return node ? { props: node.binding } : null;
    },
    documentVariableNames: () => catalogDocumentVariableNames(graph()),
    target: () => ({
      projectId: graph().projectId,
      revision: graph().revision,
    }),
    commit(write) {
      // API rows a reduce carried (a renamed field moves them too) stay the store's.
      const runtime = new Map(useDataStore.getState().runtimeRows);
      let runtimeChanged = false;
      for (const table of write.collections ?? [])
        if (table.runtimeData && runtime.get(table.id) !== table.runtimeData) {
          runtime.set(table.id, table.runtimeData);
          runtimeChanged = true;
        }
      for (const id of write.collectionsDeleted ?? [])
        runtimeChanged = runtime.delete(id) || runtimeChanged;
      const commands: CatalogCommand[] = [];
      // ADR-288 — a project variable whose name changes renames through `renameVariable` first
      // (its `{{ old }}` readers follow; a taken or capturing name refuses the whole step).
      for (const variable of write.variables ?? []) {
        const id = `${VARIABLE}${variable.id}` as ProjectVariableId;
        const current = graph().getEntry(id);
        if (
          current?.kind === "projectVariable" &&
          current.name !== variable.name
        )
          commands.push(
            renameVariable({ variableId: id, name: variable.name }),
          );
      }
      // (A collection's entry is made inside the step: the Pages system collection's write-back
      //  reads the document the step plans against, and refuses as a step does — ADR-337.)
      const putsFor = (reader: Reader): DataEntry[] => {
        const collections = (write.collections ?? []).map((table) =>
          toCollectionEntry(table, reader),
        );
        return [
          ...collections,
          // (ADR-337 Decision 1 — a first 「Page」 column makes the Pages system collection it reads,
          //  in the same step: its lists read the pages from there.)
          ...(collections.some(
            (entry) =>
              !isPagesSystemCollection(entry) && entry.schema.some(isPageField),
          ) &&
          !reader.getEntry(PAGES_SYSTEM_COLLECTION_ID) &&
          !collections.some(isPagesSystemCollection)
            ? [pagesSystemEntry()]
            : []),
          ...(write.servers ?? []).map(toApiServerEntry),
          ...(write.endpoints ?? []).map(toEndpointEntry),
          ...(write.variables ?? []).map(toProjectVariableEntry),
        ];
      };
      const putCount =
        (write.collections?.length ?? 0) +
        (write.endpoints?.length ?? 0) +
        (write.servers?.length ?? 0) +
        (write.variables?.length ?? 0);
      const removeIds = [
        ...(write.collectionsDeleted ?? []).map(
          (id) => `${COLLECTION}${id}` as DataCollectionId,
        ),
        ...(write.endpointsDeleted ?? []).map(
          (id) => `${ENDPOINT}${id}` as DataEndpointId,
        ),
        ...(write.serversDeleted ?? []).map(
          (id) => `${API_SERVER}${id}` as DataApiServerId,
        ),
        ...(write.variablesDeleted ?? []).map(
          (id) => `${VARIABLE}${id}` as ProjectVariableId,
        ),
      ];
      if (putCount || removeIds.length)
        commands.push((reader) => {
          const puts = setDataEntries({ puts: putsFor(reader), removeIds });
          // (ADR-337 Phase 4 — a Pages row's name · route · parent edit is the page's: its command
          //  in this step, after the entry — rows store no system value, so the order is free.)
          const pages = pagesEditCommands(write.collections ?? [], reader);
          return pages.length
            ? composeOver(reader, label(write.payload), [puts, ...pages])
            : puts(reader);
        });
      for (const { elementId, binding } of write.bindings ?? []) {
        const node = nodeOf(elementId);
        if (!node) throw new Error(`ELEMENT_NOT_FOUND: ${elementId}`);
        const ref = catalogBindingRef(binding ?? undefined);
        if (ref === null) throw new Error(`UNSUPPORTED_BINDING: ${elementId}`);
        commands.push(
          catalogBindingCommand([{ kind: "node", id: node.id as NodeId }], ref),
        );
      }
      commands.push(...((write.document ?? []) as CatalogCommand[]));
      if (runtimeChanged) useDataStore.setState({ runtimeRows: runtime });
      if (!commands.length) return;
      const name = label(write.payload);
      workspace.execute((reader) => {
        // (The edited · connected node stays selected.)
        const { selectAfter: _selectAfter, ...plan } =
          commands.length > 1
            ? composeOver(reader, name, commands)
            : commands[0]!(reader);
        return { ...plan, label: name };
      });
    },
  });
  return () => {
    unsubscribe();
    setDataDefinitionSink(null);
  };
}
