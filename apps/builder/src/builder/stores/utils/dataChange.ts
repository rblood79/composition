/**
 * `DataChange` 적용기 (ADR-152 §2-3, Phase 1c · ADR-213 Phase 2 bind_element).
 *
 * 데이터 편집의 단일 진입점 — 사람 UI · import · AI (ADR-213) · agent 가 만든
 * `DataChange` 를 받아 (a) 검증 → (b) 파급 (rename 은 행도 옮긴다) → (c) History
 * `type:"data"` entry 1개 (역연산 `inverse` 동봉) → (d) 메모리 + IndexedDB →
 * (e) Canvas 동기화 순으로 처리한다. undo/redo 는 `inverse` / `ops` 를
 * `record:false` 로 재적용한다 (`historyActions.ts` early-branch).
 *
 * `reduceDataOps` 는 순수 함수다 — 모든 op 를 메모리 사본 위에서 먼저 끝까지 돌리고
 * (all-or-nothing), 그 결과만 저장한다. 검증 실패는 아무것도 바꾸지 않는다.
 *
 * 왕복 불변식: `reduce(reduce(S, ops).inverse)` 는 S 로 돌아온다 (테스트가 op 별로
 * 고정). undo 로 되살아난 collection · 필드는 **같은 id** 를 갖는다 — canonical 문서의
 * `collectionId` · `{#id}` 참조가 끊기지 않게.
 */
import { translateStored } from "../../../i18n/loadMessages";
import type { FormatterVariables } from "../../../i18n/messages/shared";
import type { CollectionPeriod } from "../../../../../../packages/shared/src/catalog/document/types";
import type { StateCreator } from "zustand";
import {
  resolveField,
  type ApiEndpointDraft,
  type ApiServerDraft,
  type DataChange,
  type DataChangeOrigin,
  type DataOp,
  type VariableDefinition,
} from "@composition/shared";
import { derivedCheckNeedsEngine } from "../../../../../../packages/shared/src/collections/derivedField";
import {
  formulaRuntimeSync,
  loadFormulaEngine,
} from "../../../../../../packages/shared/src/collections/formula/engine";
import type { EndpointQuerySerialization } from "../../../../../../packages/shared/src/collections/view/serialize";
import {
  apiScopeOf,
  apiServerAddressProblem,
  isApiServerKey,
} from "../../../../../../packages/shared/src/collections/apiServerAddress";
import { redactEndpointSecrets } from "../../../services/ai/security/redactEndpointAuth";
import { normalizeCollection } from "../../../utils/data/normalizeCollection";
import { renameRowsKey } from "../../../utils/data/schemaMigration";
import { variableDefaultForType } from "../../../../../../packages/shared/src/catalog/runtime/variableTypeChange";
import { ENCODING_FIELD_TYPE } from "../../../../../../packages/shared/src/collections/intake/encodingKinds";
import {
  fieldMeaningProblem,
  fieldTypeCannotName,
} from "../../../../../../packages/shared/src/catalog/document/fieldMeaningValues";
import { DEFAULT_API_TIMEOUT_MS } from "./apiTimeout";
import type {
  ApiEndpoint,
  ApiServer,
  DataField,
  DataStoreActions,
  DataStoreState,
  DataTable,
  Variable,
} from "../../../types/builder/data.types";

type DataStore = DataStoreState & DataStoreActions;
type SetState = Parameters<StateCreator<DataStore>>[0];
type GetState = Parameters<StateCreator<DataStore>>[1];
type Row = Record<string, unknown>;

export class DataChangeError extends Error {
  constructor(
    private readonly messageKey: string,
    readonly op?: DataOp,
    private readonly params?: FormatterVariables,
  ) {
    super();
    this.name = "DataChangeError";
  }

  // Keep reduction independent of the UI locale. Resolve only when a consumer reads the error.
  override get message(): string {
    return translateStored(this.messageKey, this.params);
  }
}

export interface ReduceContext {
  /** `create_collection` / `define_variable` 에 projectId 가 없을 때의 기본값. */
  projectId?: string;
  /**
   * ADR-214 — 프로젝트 변수 (store 의 name 키 Map). `define_variable` 축의 시작 상태.
   * 생략하면 빈 Map (collections 전용 호출 호환).
   */
  variables?: ReadonlyMap<string, Variable>;
  /**
   * ADR-214 HC5 — canonical 문서의 페이지 · 요소 변수 이름 (예약어). 프로젝트 변수는 모든
   * 가시성 사슬의 끝이라 문서 안 어떤 이름과도 겹치면 안 된다. 적용기가 활성 문서에서 모은다.
   */
  documentVariableNames?: ReadonlySet<string>;
  /**
   * ADR-213 Phase 4 — API endpoint (store 의 name 키 Map). `define_endpoint` ·
   * `delete_endpoint` 축의 시작 상태. 생략하면 빈 Map.
   */
  apiEndpoints?: ReadonlyMap<string, ApiEndpoint>;
  /** ADR-356 — the API servers by key (absent = none). */
  apiServers?: ReadonlyMap<string, ApiServer>;
  /**
   * The author read the definitions with their credentials redacted (AI · agent): a `{{secret.KEY}}`
   * it gives back means "unchanged". A person's `{{secret.KEY}}` is the value itself.
   */
  readsRedacted?: boolean;
}

export interface ReduceResult {
  collections: Map<string, DataTable>;
  /** 정규화된 op (부여된 id · projectId 가 실린다) — History 에는 이것을 담는다. */
  applied: DataOp[];
  /** 역연산 — 역순. 적용하면 원상. */
  inverse: DataOp[];
  /** 저장 대상 — upsert 는 결과 Map 에서, delete 는 이전 Map 에서 읽는다. */
  upserted: Set<string>;
  deleted: Set<string>;
  /** ADR-214 — 프로젝트 변수 축 (name 키 Map · 저장 대상은 variable id). */
  variables: Map<string, Variable>;
  variablesUpserted: Set<string>;
  variablesDeleted: Set<string>;
  /** ADR-213 Phase 4 — API endpoint 축 (name 키 Map · 저장 대상은 endpoint id). */
  apiEndpoints: Map<string, ApiEndpoint>;
  endpointsUpserted: Set<string>;
  endpointsDeleted: Set<string>;
  /** ADR-356 — the API servers (by key; written by id). */
  apiServers: Map<string, ApiServer>;
  serversUpserted: Set<string>;
  serversDeleted: Set<string>;
}

// ============================================
// Pure reducer
// ============================================

function requireCollection(
  collections: ReadonlyMap<string, DataTable>,
  op: DataOp & { collectionId: string },
): DataTable {
  const { collectionId } = op;
  const found = collections.get(collectionId);
  if (!found)
    throw new DataChangeError("dataError.collectionMissing", op, {
      id: op.collectionId,
    });
  return found;
}

function requireFieldIndex(
  collection: DataTable,
  fieldId: string,
  op: DataOp,
): number {
  const field = resolveField(collection.schema, fieldId);
  const index = field ? collection.schema.indexOf(field) : -1;
  if (index < 0)
    throw new DataChangeError("dataError.fieldMissing", op, { id: fieldId });
  return index;
}

function requireRowIndex(collection: DataTable, rowIndex: number, op: DataOp) {
  if (rowIndex < 0 || rowIndex >= collection.mockData.length)
    throw new DataChangeError("dataError.rowBounds", op, {
      index: rowIndex,
      count: collection.mockData.length,
    });
}

function newCollectionId(): string {
  return crypto.randomUUID();
}

/** `null` 은 키 제거 (`DataFieldPatchSchema` 계약). */
function applyFieldPatch(
  field: DataField,
  patch: Record<string, unknown>,
): DataField {
  const next: Record<string, unknown> = { ...field };
  for (const [key, value] of Object.entries(patch)) {
    if (value === null || value === undefined) delete next[key];
    else next[key] = value;
  }
  return next as unknown as DataField;
}

/** 이전 값 patch — 없던 키는 `null` (되돌릴 때 제거). */
function inverseFieldPatch(
  field: DataField,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const prev: Record<string, unknown> = {};
  for (const key of Object.keys(patch)) {
    const value = (field as unknown as Record<string, unknown>)[key];
    prev[key] = value === undefined ? null : value;
  }
  return prev;
}

// ============================================
// ADR-341 — 필드 의미 정의의 딸린 값
// ============================================

/** The meaning keys a type change drops when the new type does not take them (inverse restores). */
const TYPE_BOUND_MEANING_KEYS = new Set([
  "options",
  "numberFormat",
  "unit",
  "aggregate",
  "role",
  "titleField",
]);

/**
 * ADR-341 — a type change keeps a meaning property only while it fits the new type (the same check
 * the document runs — `fieldMeaningProblem`). Returns the patch with `null` for each that does not.
 */
function withTypeBoundMeaning(
  field: DataField,
  patch: Record<string, unknown>,
  schema: readonly DataField[],
): Record<string, unknown> {
  if (patch.type === undefined || patch.type === field.type) return patch;
  let next = patch;
  for (let pass = 0; pass < TYPE_BOUND_MEANING_KEYS.size; pass += 1) {
    const candidate = applyFieldPatch(field, next);
    const problem = fieldMeaningProblem(
      candidate as unknown as Record<string, unknown>,
      schema.map((item) =>
        item === field ? candidate : item,
      ) as unknown as Record<string, unknown>[],
    );
    if (
      !problem ||
      !TYPE_BOUND_MEANING_KEYS.has(problem.key) ||
      next[problem.key] !== undefined
    )
      return next;
    next = { ...next, [problem.key]: null };
  }
  return next;
}

/** A field a sibling's `unit` reads (`{fieldId}`) — the ones to clear when it goes or stops being text. */
function unitReaders(
  schema: readonly DataField[],
  fieldId: string | undefined,
) {
  if (!fieldId) return [];
  return schema.filter(
    (item) =>
      item.unit !== undefined &&
      "fieldId" in item.unit &&
      item.unit.fieldId === fieldId,
  );
}

/** Put the cleared `unit` of each reader back (the inverse of dropping a unit field's link). */
function restoreUnits(
  out: { inverse: DataOp[] },
  collectionId: string,
  readers: readonly DataField[],
) {
  for (const reader of readers)
    out.inverse.unshift({
      op: "update_field",
      collectionId,
      fieldId: reader.id as string,
      patch: { unit: reader.unit },
    });
}

/** ADR-341 Decision 4 — a mock row's choice value renamed (an `array` field's each element too). */
function renameOptionValuesIn(
  rows: readonly Row[],
  key: string,
  renames: readonly { from: string | number; to: string | number }[],
): { rows: Row[]; changed: { index: number; before: unknown }[] } {
  const changed: { index: number; before: unknown }[] = [];
  if (!renames.length) return { rows: rows as Row[], changed };
  const map = new Map(renames.map((item) => [item.from, item.to]));
  const one = (value: unknown) =>
    (typeof value === "string" || typeof value === "number") && map.has(value)
      ? map.get(value)
      : value;
  const next = rows.map((row, index) => {
    if (!(key in row)) return row;
    const value = row[key];
    const renamed = Array.isArray(value) ? value.map(one) : one(value);
    if (
      Array.isArray(value)
        ? (renamed as unknown[]).every((item, i) => item === value[i])
        : renamed === value
    )
      return row;
    changed.push({ index, before: value });
    return { ...row, [key]: renamed };
  });
  return { rows: changed.length ? next : (rows as Row[]), changed };
}

// ============================================
// ADR-214 — 프로젝트 변수 축 (`define_variable`)
// ============================================

function findVariableById(
  variables: ReadonlyMap<string, Variable>,
  variableId: string,
): Variable | undefined {
  for (const variable of variables.values()) {
    if (variable.id === variableId) return variable;
  }
  return undefined;
}

/** 저장된 `Variable` → op 의 `definition` (inverse 에 싣는 형태). */
function toVariableDefinition(variable: Variable): VariableDefinition {
  return {
    name: variable.name,
    type: variable.type,
    ...(variable.defaultValue !== undefined
      ? { defaultValue: variable.defaultValue }
      : {}),
    persist: variable.persist ?? false,
  };
}

/**
 * HC5 — 프로젝트 변수 이름은 store 의 다른 변수 · 문서 안 페이지/요소 state 이름과 겹칠 수 없다.
 * 검증기 자체는 shared `findVariableNameConflict` 가 정본이나, 적용기는 문서 대신 미리 모은
 * 이름 집합 (`ctx.documentVariableNames`) 을 받아 reduce 를 순수하게 유지한다.
 */
function assertVariableNameAvailable(
  variables: ReadonlyMap<string, Variable>,
  name: string,
  selfId: string | null,
  ctx: ReduceContext,
  op: DataOp,
): void {
  for (const variable of variables.values()) {
    if (variable.id !== selfId && variable.name.trim() === name) {
      throw new DataChangeError("dataError.variableDuplicate", op, {
        name,
        id: variable.id,
      });
    }
  }
  if (ctx.documentVariableNames?.has(name)) {
    throw new DataChangeError("dataError.variableConflict", op, { name });
  }
}

function reduceDefineVariable(
  op: Extract<DataOp, { op: "define_variable" }>,
  ctx: ReduceContext,
  out: ReduceResult,
): void {
  const { variables } = out;
  const stamp = new Date().toISOString();

  if (op.definition === null) {
    if (!op.variableId) throw new DataChangeError("dataError.variableId", op);
    const existing = findVariableById(variables, op.variableId);
    if (!existing)
      throw new DataChangeError("dataError.variableMissing", op, {
        id: op.variableId,
      });
    variables.delete(existing.name);
    out.variablesDeleted.add(existing.id);
    out.variablesUpserted.delete(existing.id);
    out.applied.push(op);
    out.inverse.unshift({
      op: "define_variable",
      variableId: existing.id,
      definition: toVariableDefinition(existing),
    });
    return;
  }

  const name = op.definition.name.trim();
  if (!name) throw new DataChangeError("dataError.variableName", op);
  const existing = op.variableId
    ? findVariableById(variables, op.variableId)
    : undefined;
  assertVariableNameAvailable(variables, name, existing?.id ?? null, ctx, op);

  if (existing) {
    // update — name/type/defaultValue/persist 만 쓰고 나머지 (owner · scope · page_id ·
    //   migrationStatus 배지 · validation) 는 보존한다. 배지 해소는 Phase 5 의 명시 UI.
    const next: Variable = {
      ...existing,
      name,
      type: op.definition.type,
      persist: op.definition.persist ?? existing.persist ?? false,
      updated_at: stamp,
    };
    // ADR-288 결정 1 — on a type change the default stays only when it fits the new type.
    const defaultValue =
      op.definition.type !== existing.type
        ? variableDefaultForType(
            op.definition.type,
            op.definition.defaultValue,
            "project",
          )
        : op.definition.defaultValue;
    if (defaultValue !== undefined) {
      next.defaultValue = defaultValue;
    } else {
      delete next.defaultValue;
    }
    variables.delete(existing.name);
    variables.set(name, next);
    out.variablesUpserted.add(existing.id);
    out.applied.push({ ...op, variableId: existing.id });
    out.inverse.unshift({
      op: "define_variable",
      variableId: existing.id,
      definition: toVariableDefinition(existing),
    });
    return;
  }

  // create (variableId 가 있으면 undo 가 같은 id 로 되살리는 경우 — 참조 보존)
  const projectId = ctx.projectId ?? [...variables.values()][0]?.project_id;
  if (!projectId) throw new DataChangeError("dataError.projectMissing", op);
  const id = op.variableId ?? crypto.randomUUID();
  const created: Variable = {
    id,
    name,
    project_id: projectId,
    type: op.definition.type,
    ...(op.definition.defaultValue !== undefined
      ? { defaultValue: op.definition.defaultValue }
      : {}),
    persist: op.definition.persist ?? false,
    scope: "global",
    owner: { kind: "project" },
    created_at: stamp,
    updated_at: stamp,
  };
  variables.set(name, created);
  out.variablesUpserted.add(id);
  out.variablesDeleted.delete(id);
  out.applied.push({ ...op, variableId: id });
  out.inverse.unshift({
    op: "define_variable",
    variableId: id,
    definition: null,
  });
}

// ============================================
// ADR-213 Phase 4 — API endpoint 축 (`define_endpoint` · `delete_endpoint`)
// ============================================

function findEndpointById(
  endpoints: ReadonlyMap<string, ApiEndpoint>,
  endpointId: string,
): ApiEndpoint | undefined {
  for (const endpoint of endpoints.values()) {
    if (endpoint.id === endpointId) return endpoint;
  }
  return undefined;
}

/** 저장된 `ApiEndpoint` → op 의 `endpoint` draft (inverse 에 싣는 형태 — 전체 정의). */
/**
 * The response paths a draft gives (`cursorPath` · `selectedKeysPath` · `totalPath` · `errorsPath` — the Preview
 * session's `useAsyncList` load): a value sets one, `""` clears it, none keeps it.
 */
function withResponsePaths(
  mapping: ApiEndpoint["responseMapping"],
  draft: ApiEndpointDraft,
): ApiEndpoint["responseMapping"] {
  const next = { ...mapping };
  for (const key of [
    "cursorPath",
    "selectedKeysPath",
    "totalPath",
    "errorsPath",
    // (ADR-342 — the last page · the next page · a totals row · the server's clock · a hierarchy's row count.)
    "lastPath",
    "hasNextPath",
    "totalsPath",
    "serverTimePath",
    "treeCountPath",
  ] as const) {
    const value = draft[key];
    if (value === undefined) continue;
    if (value) next[key] = value;
    else delete next[key];
  }
  // (ADR-322 Phase 6 — the keys-unique declaration: `true` sets it, `false` clears it.)
  if (draft.keysUnique === true) next.keysUnique = true;
  else if (draft.keysUnique === false) delete next.keysUnique;
  return next;
}

/** A draft's Auth preset: a value sets it, `null` clears it, none keeps it. */
function withAuth(
  existing: ApiEndpoint | undefined,
  draft: ApiEndpointDraft,
): Pick<ApiEndpoint, "auth"> {
  const value = draft.auth === undefined ? existing?.auth : draft.auth;
  return value ? { auth: value } : {};
}

/** ADR-284 — a draft's query format: a value sets it, `null` clears it, none keeps it. */
function withQuerySerialization(
  existing: ApiEndpoint | undefined,
  draft: ApiEndpointDraft,
): Pick<ApiEndpoint, "querySerialization"> {
  const value =
    draft.querySerialization === undefined
      ? existing?.querySerialization
      : (draft.querySerialization ?? undefined);
  return value
    ? { querySerialization: value as EndpointQuerySerialization }
    : {};
}

export function toEndpointDraft(endpoint: ApiEndpoint): ApiEndpointDraft {
  return {
    id: endpoint.id,
    name: endpoint.name,
    ...(endpoint.description !== undefined
      ? { description: endpoint.description }
      : {}),
    method: endpoint.method,
    server: endpoint.server.key,
    path: endpoint.path,
    headers: endpoint.headers,
    queryParams: endpoint.queryParams,
    bodyType: endpoint.bodyType,
    ...(endpoint.bodyTemplate !== undefined
      ? { bodyTemplate: endpoint.bodyTemplate }
      : {}),
    dataPath: endpoint.responseMapping?.dataPath ?? "",
    // (Always — `""` = none, so an undo takes a path it added away again.)
    cursorPath: endpoint.responseMapping?.cursorPath ?? "",
    selectedKeysPath: endpoint.responseMapping?.selectedKeysPath ?? "",
    totalPath: endpoint.responseMapping?.totalPath ?? "",
    errorsPath: endpoint.responseMapping?.errorsPath ?? "",
    lastPath: endpoint.responseMapping?.lastPath ?? "",
    hasNextPath: endpoint.responseMapping?.hasNextPath ?? "",
    totalsPath: endpoint.responseMapping?.totalsPath ?? "",
    serverTimePath: endpoint.responseMapping?.serverTimePath ?? "",
    treeCountPath: endpoint.responseMapping?.treeCountPath ?? "",
    keysUnique: endpoint.responseMapping?.keysUnique === true,
    querySerialization: endpoint.querySerialization ?? null,
    // (Always — `null` = none stored, so an undo takes a preset the Auth tab set away again.)
    auth: endpoint.auth ?? null,
    ...(endpoint.targetCollectionId !== undefined
      ? { targetCollectionId: endpoint.targetCollectionId }
      : {}),
    ...(endpoint.uploadDryRun !== undefined
      ? { uploadDryRun: endpoint.uploadDryRun }
      : {}),
  };
}

function assertEndpointNameAvailable(
  endpoints: ReadonlyMap<string, ApiEndpoint>,
  name: string,
  selfId: string | null,
  op: DataOp,
): void {
  for (const endpoint of endpoints.values()) {
    if (endpoint.id !== selfId && endpoint.name.trim() === name) {
      throw new DataChangeError("dataError.endpointDuplicate", op, {
        name,
        id: endpoint.id,
      });
    }
  }
}

/**
 * ADR-213 HC5 후반 — AI 는 redactor 를 지난 정의 (`{{secret.KEY}}`) 만 보므로, 제안 patch 의
 * placeholder 값은 "이 값은 그대로" 라는 뜻이다 (`ReduceContext.readsRedacted` — 사람이 저장한 참조에는
 * 쓰지 않는다: 평문을 참조로 바꿔도 평문이 남았다). 같은 키의 기존 원문이 있으면 보존하고,
 * 새 키의 placeholder 는 그대로 둔다 (ADR-212 Phase 4 vault 참조 문법과 같다). live 에서
 * AI 가 돌려준 정의를 그대로 적용해 X-API-Key · Cookie 원문이 placeholder 로 덮인 것을 보고
 * 넣었다.
 */
const SECRET_PLACEHOLDER =
  /^\s*(?:bearer\s+|basic\s+)?\{\{secret\.[^}]+\}\}\s*$/i;

function preserveSecrets<T extends { key: string; value: string }>(
  incoming: readonly T[],
  existing: readonly { key: string; value: string }[],
): T[] {
  const byKey = new Map(
    existing.map((entry) => [entry.key.trim().toLowerCase(), entry.value]),
  );
  return incoming.map((entry) => {
    if (!SECRET_PLACEHOLDER.test(entry.value)) return entry;
    const previous = byKey.get(entry.key.trim().toLowerCase());
    if (previous === undefined || SECRET_PLACEHOLDER.test(previous))
      return entry;
    return { ...entry, value: previous };
  });
}

/** Whether both addresses are of one origin. */
const sameDestination = (a: ApiServer, b: ApiServer): boolean =>
  a.baseUrl === b.baseUrl ||
  apiScopeOf(a.baseUrl).origin === apiScopeOf(b.baseUrl).origin;

/** The endpoint with its stored credentials out — another address must not get them. */
const withoutCredentials = (endpoint: ApiEndpoint): ApiEndpoint =>
  redactEndpointSecrets({
    ...endpoint,
    path: endpoint.path ?? "",
    headers: endpoint.headers ?? [],
    queryParams: endpoint.queryParams ?? [],
  });

const toServerDraft = ({ id, ...server }: ApiServer): ApiServerDraft => ({
  id,
  ...server,
});

/**
 * ADR-356 — adds or edits an API server. An edit by an author who saw the definitions redacted (AI ·
 * agent) that moves it to another origin takes the written credentials of its endpoints away, as
 * giving an endpoint another address does: the new server must not receive them.
 */
function reduceDefineApiServer(
  op: Extract<DataOp, { op: "define_api_server" }>,
  ctx: ReduceContext,
  out: ReduceResult,
): void {
  const { apiServers } = out;
  const draft = op.server;
  const key = draft.key.trim();
  if (!isApiServerKey(key))
    throw new DataChangeError("dataError.serverKey", op, { key });
  if (apiServerAddressProblem(draft.baseUrl))
    throw new DataChangeError("dataError.serverAddress", op);
  const existing = draft.id
    ? [...apiServers.values()].find((server) => server.id === draft.id)
    : apiServers.get(key);
  const holder = apiServers.get(key);
  if (holder && holder.id !== existing?.id)
    throw new DataChangeError("dataError.serverKeyTaken", op, { key });
  const next: ApiServer = {
    id: existing?.id ?? draft.id ?? crypto.randomUUID(),
    key,
    name: draft.name?.trim() || existing?.name || key,
    baseUrl: draft.baseUrl,
    credentials: draft.credentials ?? existing?.credentials ?? "same-origin",
  };
  if (existing) apiServers.delete(existing.key);
  apiServers.set(key, next);
  out.serversUpserted.add(next.id);
  out.serversDeleted.delete(next.id);
  out.applied.push({ ...op, server: toServerDraft(next) });
  if (!existing) {
    out.inverse.unshift({ op: "delete_api_server", serverId: next.id });
    return;
  }
  const strips = ctx.readsRedacted && !sameDestination(existing, next);
  const before: DataOp[] = [];
  for (const [name, endpoint] of out.apiEndpoints) {
    if (endpoint.serverId !== next.id) continue;
    const moved = { ...endpoint, server: next };
    if (!strips) {
      out.apiEndpoints.set(name, moved);
      continue;
    }
    before.push({ op: "define_endpoint", endpoint: toEndpointDraft(endpoint) });
    out.apiEndpoints.set(name, withoutCredentials(moved));
    out.endpointsUpserted.add(endpoint.id);
  }
  out.inverse.unshift(
    { op: "define_api_server", server: toServerDraft(existing) },
    ...before,
  );
}

function reduceDeleteApiServer(
  op: Extract<DataOp, { op: "delete_api_server" }>,
  out: ReduceResult,
): void {
  const existing = [...out.apiServers.values()].find(
    (server) => server.id === op.serverId,
  );
  if (!existing)
    throw new DataChangeError("dataError.serverMissing", op, {
      key: op.serverId,
    });
  const user = [...out.apiEndpoints.values()].find(
    (endpoint) => endpoint.serverId === existing.id,
  );
  if (user)
    throw new DataChangeError("dataError.serverInUse", op, {
      key: existing.key,
      name: user.name,
    });
  out.apiServers.delete(existing.key);
  out.serversDeleted.add(existing.id);
  out.serversUpserted.delete(existing.id);
  out.applied.push(op);
  out.inverse.unshift({
    op: "define_api_server",
    server: toServerDraft(existing),
  });
}

function reduceDefineEndpoint(
  op: Extract<DataOp, { op: "define_endpoint" }>,
  ctx: ReduceContext,
  out: ReduceResult,
): void {
  const { apiEndpoints } = out;
  const draft = op.endpoint;
  const stamp = new Date().toISOString();
  const name = draft.name.trim();
  if (!name) throw new DataChangeError("dataError.endpointName", op);
  const existing = draft.id
    ? findEndpointById(apiEndpoints, draft.id)
    : undefined;
  assertEndpointNameAvailable(apiEndpoints, name, existing?.id ?? null, op);
  // (Of the change so far: one change adds a server and the endpoint naming it.)
  const server = out.apiServers.get(draft.server);
  if (!server)
    throw new DataChangeError("dataError.serverMissing", op, {
      key: draft.server,
    });

  if (existing) {
    // update — draft 가 준 필드만 덮는다 (headers/queryParams 는 배열 교체). 나머지
    //   (project_id · executionMode · serverConfig · timeout · retryCount · targetCollection
    //   이름 · created_at) 는 보존.
    //   The stored credentials belong to the address they were written for: another one gets only
    //   what the draft itself gives (a person's save gives every field).
    const same = sameDestination(existing.server, server);
    const kept = same ? existing : withoutCredentials(existing);
    const values = <T extends { key: string; value: string }>(
      incoming: T[],
      stored: readonly { key: string; value: string }[],
    ) => (ctx.readsRedacted ? preserveSecrets(incoming, stored) : incoming);
    const next: ApiEndpoint = {
      ...kept,
      name,
      method: draft.method,
      serverId: server.id,
      server,
      path: draft.path,
      ...(draft.description !== undefined
        ? { description: draft.description }
        : {}),
      ...(draft.headers !== undefined
        ? { headers: values(draft.headers, kept.headers) }
        : {}),
      ...(draft.queryParams !== undefined
        ? {
            queryParams: values(draft.queryParams, kept.queryParams),
          }
        : {}),
      ...(draft.bodyType !== undefined ? { bodyType: draft.bodyType } : {}),
      ...(draft.bodyTemplate !== undefined
        ? { bodyTemplate: draft.bodyTemplate }
        : {}),
      ...(draft.uploadDryRun !== undefined
        ? { uploadDryRun: draft.uploadDryRun }
        : {}),
      ...withQuerySerialization(existing, draft),
      ...withAuth(existing, draft),
      responseMapping: withResponsePaths(
        draft.dataPath !== undefined
          ? { ...existing.responseMapping, dataPath: draft.dataPath }
          : existing.responseMapping,
        draft,
      ),
      ...(draft.targetCollectionId !== undefined
        ? { targetCollectionId: draft.targetCollectionId }
        : {}),
      updated_at: stamp,
    };
    if (draft.querySerialization === null) delete next.querySerialization;
    if (draft.auth === null) delete next.auth;
    apiEndpoints.delete(existing.name);
    apiEndpoints.set(name, next);
    out.endpointsUpserted.add(existing.id);
    out.applied.push({ ...op, endpoint: { ...draft, id: existing.id } });
    out.inverse.unshift({
      op: "define_endpoint",
      endpoint: toEndpointDraft(existing),
    });
    return;
  }

  // create (draft.id 가 있으면 undo 가 같은 id 로 되살리는 경우 — 참조 보존)
  const projectId = ctx.projectId ?? [...apiEndpoints.values()][0]?.project_id;
  if (!projectId) throw new DataChangeError("dataError.projectMissing", op);
  const id = draft.id ?? crypto.randomUUID();
  const created: ApiEndpoint = {
    id,
    name,
    project_id: projectId,
    ...(draft.description !== undefined
      ? { description: draft.description }
      : {}),
    method: draft.method,
    serverId: server.id,
    server,
    path: draft.path,
    headers: draft.headers ?? [],
    queryParams: draft.queryParams ?? [],
    bodyType: draft.bodyType ?? "none",
    ...(draft.bodyTemplate !== undefined
      ? { bodyTemplate: draft.bodyTemplate }
      : {}),
    responseMapping: withResponsePaths(
      { dataPath: draft.dataPath ?? "" },
      draft,
    ),
    ...withQuerySerialization(undefined, draft),
    ...withAuth(undefined, draft),
    ...(draft.targetCollectionId !== undefined
      ? { targetCollectionId: draft.targetCollectionId }
      : {}),
    ...(draft.uploadDryRun !== undefined
      ? { uploadDryRun: draft.uploadDryRun }
      : {}),
    executionMode: "client",
    timeout: DEFAULT_API_TIMEOUT_MS,
    retryCount: 0,
    created_at: stamp,
    updated_at: stamp,
  };
  apiEndpoints.set(name, created);
  out.endpointsUpserted.add(id);
  out.endpointsDeleted.delete(id);
  out.applied.push({ ...op, endpoint: { ...draft, id } });
  out.inverse.unshift({ op: "delete_endpoint", endpointId: id });
}

function reduceDeleteEndpoint(
  op: Extract<DataOp, { op: "delete_endpoint" }>,
  out: ReduceResult,
): void {
  const existing = findEndpointById(out.apiEndpoints, op.endpointId);
  if (!existing) {
    throw new DataChangeError("dataError.endpointMissing", op, {
      id: op.endpointId,
    });
  }
  out.apiEndpoints.delete(existing.name);
  out.endpointsDeleted.add(existing.id);
  out.endpointsUpserted.delete(existing.id);
  out.applied.push(op);
  out.inverse.unshift({
    op: "define_endpoint",
    endpoint: toEndpointDraft(existing),
  });
}

function reduceOne(
  collections: Map<string, DataTable>,
  op: DataOp,
  ctx: ReduceContext,
  out: ReduceResult,
): void {
  const stamp = new Date().toISOString();
  const touch = (next: DataTable) => {
    collections.set(next.id, { ...next, updated_at: stamp });
    out.upserted.add(next.id);
  };

  switch (op.op) {
    case "create_collection": {
      const projectId =
        op.projectId ??
        ctx.projectId ??
        [...collections.values()][0]?.project_id;
      if (!projectId) throw new DataChangeError("dataError.projectMissing", op);
      const id = op.id ?? newCollectionId();
      if (collections.has(id))
        throw new DataChangeError("dataError.collectionDuplicate", op, { id });
      const created = normalizeCollection({
        id,
        name: op.name,
        project_id: projectId,
        description: op.description,
        schema: op.schema as DataField[],
        mockData: (op.rows ?? []) as Row[],
        useMockData: op.source !== "api",
        ...(op.keyField !== undefined ? { keyField: op.keyField } : {}),
        ...(op.titleField !== undefined ? { titleField: op.titleField } : {}),
        ...(op.periods !== undefined ? { periods: op.periods } : {}),
        ...(op.actions !== undefined ? { actions: op.actions } : {}),
        created_at: stamp,
        updated_at: stamp,
      }).collection;
      collections.set(id, created);
      out.upserted.add(id);
      out.deleted.delete(id);
      out.applied.push({
        ...op,
        id,
        projectId,
        schema: created.schema,
      });
      out.inverse.unshift({ op: "delete_collection", collectionId: id });
      return;
    }
    case "delete_collection": {
      const existing = requireCollection(collections, op);
      collections.delete(op.collectionId);
      out.deleted.add(op.collectionId);
      out.upserted.delete(op.collectionId);
      out.applied.push(op);
      out.inverse.unshift({
        op: "create_collection",
        id: existing.id,
        projectId: existing.project_id,
        name: existing.name,
        ...(existing.description !== undefined
          ? { description: existing.description }
          : {}),
        ...(existing.actions !== undefined
          ? { actions: existing.actions }
          : {}),
        schema: existing.schema,
        rows: existing.mockData,
        source: existing.useMockData ? "manual" : "api",
        ...(existing.keyField !== undefined
          ? { keyField: existing.keyField }
          : {}),
        ...(existing.titleField !== undefined
          ? { titleField: existing.titleField }
          : {}),
        ...(existing.periods !== undefined
          ? { periods: existing.periods }
          : {}),
      });
      return;
    }
    case "update_collection": {
      const existing = requireCollection(collections, op);
      const next: DataTable = { ...existing };
      const prev: {
        name?: string;
        description?: string | null;
        keyField?: string | null;
        titleField?: string | null;
        periods?: CollectionPeriod[] | null;
        actions?: DataTable["actions"] | null;
      } = {};
      if (op.patch.name !== undefined) {
        prev.name = existing.name;
        next.name = op.patch.name;
      }
      if (op.patch.description !== undefined) {
        prev.description = existing.description ?? null;
        if (op.patch.description === null) delete next.description;
        else next.description = op.patch.description;
      }
      if (op.patch.keyField !== undefined) {
        prev.keyField = existing.keyField ?? null;
        if (op.patch.keyField === null) delete next.keyField;
        else next.keyField = op.patch.keyField;
      }
      if (op.patch.titleField !== undefined) {
        prev.titleField = existing.titleField ?? null;
        if (op.patch.titleField === null) delete next.titleField;
        else next.titleField = op.patch.titleField;
      }
      if (op.patch.actions !== undefined) {
        prev.actions = existing.actions ?? null;
        if (op.patch.actions === null) delete next.actions;
        else next.actions = op.patch.actions;
      }
      if (op.patch.periods !== undefined) {
        prev.periods = existing.periods ?? null;
        if (op.patch.periods === null || op.patch.periods.length === 0)
          delete next.periods;
        else next.periods = op.patch.periods;
      }
      touch(next);
      out.applied.push(op);
      out.inverse.unshift({
        op: "update_collection",
        collectionId: op.collectionId,
        patch: prev,
      });
      return;
    }
    case "add_field": {
      const existing = requireCollection(collections, op);
      const index = Math.min(
        op.index ?? existing.schema.length,
        existing.schema.length,
      );
      const schema = [...existing.schema];
      schema.splice(index, 0, op.field as DataField);
      const normalized = normalizeCollection({
        ...existing,
        schema,
      }).collection;
      const field = normalized.schema[index];
      if (normalized.schema.some((f, i) => i !== index && f.key === field.key))
        throw new DataChangeError("dataError.fieldDuplicate", op, {
          key: field.key,
        });
      touch(normalized);
      out.applied.push({ ...op, field, index });
      out.inverse.unshift({
        op: "remove_field",
        collectionId: op.collectionId,
        fieldId: field.id as string,
      });
      return;
    }
    case "update_field": {
      const existing = requireCollection(collections, op);
      const index = requireFieldIndex(existing, op.fieldId, op);
      const field = existing.schema[index];
      // ADR-313 — a type change drops a value notation the new type does not take (inverse restores it).
      const typed =
        op.patch.type !== undefined &&
        op.patch.encoding === undefined &&
        field.encoding &&
        ENCODING_FIELD_TYPE[field.encoding.kind] !== op.patch.type
          ? { ...(op.patch as Record<string, unknown>), encoding: null }
          : (op.patch as Record<string, unknown>);
      // ADR-341 — a type change drops the meaning the new type does not take; an object's title
      //   field goes with its child (inverse restores both).
      let patch = withTypeBoundMeaning(field, typed, existing.schema);
      if (
        field.titleField !== undefined &&
        patch.titleField === undefined &&
        patch.children !== undefined &&
        !(patch.children as DataField[] | null)?.some(
          (child) => child.id === field.titleField,
        )
      )
        patch = { ...patch, titleField: null };
      const nextField = applyFieldPatch(field, patch);
      if (!nextField.key) throw new DataChangeError("dataError.fieldName", op);
      if (
        nextField.key !== field.key &&
        existing.schema.some((f) => f.key === nextField.key)
      )
        throw new DataChangeError("dataError.fieldDuplicate", op, {
          key: nextField.key,
        });
      // ADR-341 — a field that stops being text stops being a unit field (its readers lose
      //   `unit`), and one that cannot name a row stops being the title field.
      const unitGone =
        nextField.type !== "string"
          ? unitReaders(existing.schema, field.id)
          : [];
      const titleGone =
        existing.titleField !== undefined &&
        existing.titleField === field.id &&
        fieldTypeCannotName(nextField.type);
      const schema = existing.schema.map((f, i) =>
        i === index
          ? nextField
          : unitGone.includes(f)
            ? applyFieldPatch(f, { unit: null })
            : f,
      );
      const renamed = nextField.key !== field.key;
      const renames = op.renameOptionValues ?? [];
      const mockRows = renamed
        ? (renameRowsKey(existing.mockData, field.key, nextField.key) ?? [])
        : existing.mockData;
      // (ADR-341 Decision 4 — a choice value renamed: the mock rows follow; API rows are the server's.
      //  The inverse puts back exactly the rows it changed — a row that held the new value before
      //  keeps it.)
      const renamedRows = renameOptionValuesIn(
        mockRows,
        nextField.key,
        renames,
      );
      const next: DataTable = {
        ...existing,
        schema,
        mockData: renamedRows.rows,
        runtimeData: renamed
          ? renameRowsKey(existing.runtimeData, field.key, nextField.key)
          : existing.runtimeData,
      };
      if (titleGone) delete next.titleField;
      touch(next);
      out.applied.push({ ...op, fieldId: field.id ?? op.fieldId });
      if (titleGone)
        out.inverse.unshift({
          op: "update_collection",
          collectionId: op.collectionId,
          patch: { titleField: existing.titleField },
        });
      restoreUnits(out, op.collectionId, unitGone);
      out.inverse.unshift({
        op: "update_field",
        collectionId: op.collectionId,
        fieldId: field.id ?? op.fieldId,
        patch: inverseFieldPatch(field, patch),
      });
      // (Run after the field is back — `set_cell` reads the field's key then.)
      out.inverse.splice(
        1,
        0,
        ...renamedRows.changed.map(({ index, before }): DataOp => ({
          op: "set_cell",
          collectionId: op.collectionId,
          rowIndex: index,
          fieldId: field.id ?? op.fieldId,
          value: before,
        })),
      );
      return;
    }
    case "remove_field": {
      const existing = requireCollection(collections, op);
      const index = requireFieldIndex(existing, op.fieldId, op);
      const field = existing.schema[index];
      // ADR-313 — removing the key field clears the collection's key (inverse sets it back after the field).
      const wasKey =
        existing.keyField !== undefined && existing.keyField === field.id;
      // ADR-341 — removing the title field clears the collection's title; removing a unit field
      //   clears its readers' `unit` (inverse sets them back after the field).
      const wasTitle =
        existing.titleField !== undefined && existing.titleField === field.id;
      const unitGone = unitReaders(existing.schema, field.id);
      const next: DataTable = {
        ...existing,
        schema: existing.schema
          .filter((_, i) => i !== index)
          .map((f) =>
            unitGone.includes(f) ? applyFieldPatch(f, { unit: null }) : f,
          ),
      };
      if (wasKey) delete next.keyField;
      if (wasTitle) delete next.titleField;
      touch(next);
      out.applied.push({ ...op, fieldId: field.id ?? op.fieldId });
      restoreUnits(out, op.collectionId, unitGone);
      if (wasKey || wasTitle)
        out.inverse.unshift({
          op: "update_collection",
          collectionId: op.collectionId,
          patch: {
            ...(wasKey ? { keyField: existing.keyField } : {}),
            ...(wasTitle ? { titleField: existing.titleField } : {}),
          },
        });
      out.inverse.unshift({
        op: "add_field",
        collectionId: op.collectionId,
        field,
        index,
      });
      return;
    }
    case "set_cell": {
      const existing = requireCollection(collections, op);
      requireRowIndex(existing, op.rowIndex, op);
      const field =
        existing.schema[requireFieldIndex(existing, op.fieldId, op)];
      const prev = existing.mockData[op.rowIndex][field.key];
      touch({
        ...existing,
        mockData: existing.mockData.map((row, i) =>
          i === op.rowIndex ? { ...row, [field.key]: op.value } : row,
        ),
      });
      out.applied.push({ ...op, fieldId: field.id ?? op.fieldId });
      out.inverse.unshift({
        op: "set_cell",
        collectionId: op.collectionId,
        rowIndex: op.rowIndex,
        fieldId: field.id ?? op.fieldId,
        value: prev,
      });
      return;
    }
    case "insert_rows": {
      const existing = requireCollection(collections, op);
      const at = Math.min(
        op.at ?? existing.mockData.length,
        existing.mockData.length,
      );
      const mockData = [...existing.mockData];
      mockData.splice(at, 0, ...(op.rows as Row[]));
      touch({ ...existing, mockData });
      out.applied.push({ ...op, at });
      out.inverse.unshift({
        op: "remove_rows",
        collectionId: op.collectionId,
        rowIndexes: op.rows.map((_, i) => at + i),
      });
      return;
    }
    case "remove_rows": {
      const existing = requireCollection(collections, op);
      const indexes = [...new Set(op.rowIndexes)].sort((a, b) => a - b);
      for (const i of indexes) requireRowIndex(existing, i, op);
      const removed = new Set(indexes);
      touch({
        ...existing,
        mockData: existing.mockData.filter((_, i) => !removed.has(i)),
      });
      out.applied.push({ ...op, rowIndexes: indexes });
      // 오름차순 insert 가 원래 자리를 복원한다 — 앞 삽입이 뒤 index 를 밀어 주므로.
      const restores: DataOp[] = indexes.map((i) => ({
        op: "insert_rows",
        collectionId: op.collectionId,
        rows: [existing.mockData[i]],
        at: i,
      }));
      out.inverse.unshift(...restores);
      return;
    }
    case "replace_rows": {
      const existing = requireCollection(collections, op);
      touch({ ...existing, mockData: op.rows as Row[] });
      out.applied.push(op);
      out.inverse.unshift({
        op: "replace_rows",
        collectionId: op.collectionId,
        rows: existing.mockData,
      });
      return;
    }
    case "set_source": {
      // ADR-218 (R3/m3) — endpointId 확장. cardinality 0..1 (정본 = endpoint.targetCollectionId):
      //   - endpointId="<id>" : 그 endpoint 를 이 collection 에 연결(교체 — 기존 연결 해제)
      //   - endpointId=""      : 현재 연결 해제 (picker "연결 안 함")
      //   - endpointId=undefined: 링크 무변경 (source/useMockData 만)
      // 역연산 = 단일 set_source 로 **이전 연결 상태 재현** (같은 cardinality 로직 재사용):
      //   이전에 이 collection 에 연결돼 있던 endpoint 를 다시 연결(없었으면 ""=해제) + source 원복.
      const existing = requireCollection(collections, op);
      const prevMock = existing.useMockData;
      touch({ ...existing, useMockData: op.source === "manual" });

      let inverseEndpointId: string | undefined;
      if (op.endpointId !== undefined) {
        const eps = out.apiEndpoints;
        const relinkTarget = (ep: ApiEndpoint, nextTarget?: string) => {
          // 해제는 `undefined` 를 **명시 대입**한다 — adapter.update 가 `{...existing,...next}`
          // 병합이라 키를 delete 하면 IDB 에 기존 targetCollectionId 가 남는다 (영속 안 됨).
          const next: ApiEndpoint = {
            ...ep,
            targetCollectionId: nextTarget,
            updated_at: new Date().toISOString(),
          };
          eps.delete(ep.name);
          eps.set(ep.name, next);
          out.endpointsUpserted.add(ep.id);
        };
        // 이 collection 에 이미 연결된 endpoint (해제 대상 · 역연산의 재연결 대상)
        const prevLinked = [...eps.values()].find(
          (e) =>
            e.targetCollectionId === op.collectionId && e.id !== op.endpointId,
        );
        inverseEndpointId = prevLinked?.id ?? "";
        if (prevLinked) relinkTarget(prevLinked, undefined);
        if (op.endpointId !== "") {
          const target = findEndpointById(eps, op.endpointId);
          if (!target)
            throw new DataChangeError("dataError.endpointMissing", op, {
              id: op.endpointId,
            });
          if (target.targetCollectionId !== op.collectionId)
            relinkTarget(target, op.collectionId);
        }
      }

      out.applied.push(op);
      out.inverse.unshift({
        op: "set_source",
        collectionId: op.collectionId,
        source: prevMock ? "manual" : "api",
        ...(inverseEndpointId !== undefined
          ? { endpointId: inverseEndpointId }
          : {}),
      });
      return;
    }
    case "set_execution_policy": {
      // ADR-218 — 실행 정책 설정. `policy: null` = 필드 제거(manual 로 복귀).
      const existing = requireCollection(collections, op);
      const prev = existing.executionPolicy ?? null;
      const next: DataTable = { ...existing };
      if (op.policy === null) delete next.executionPolicy;
      else next.executionPolicy = op.policy;
      touch(next);
      out.applied.push(op);
      out.inverse.unshift({
        op: "set_execution_policy",
        collectionId: op.collectionId,
        policy: prev,
      });
      return;
    }
    case "bind_element":
      // canonical 문서 축 — 적용기 (`createApplyDataChangeAction`) 가 collections
      // reduce 앞에서 나누어 `DataBindingConsumer` 로 보낸다. 여기 오면 계약 위반.
      throw new DataChangeError("dataError.bindingScope", op);
    case "define_endpoint":
      // ADR-213 Phase 4 — apiEndpoints 축 (collections 무변경)
      reduceDefineEndpoint(op, ctx, out);
      return;
    case "delete_endpoint":
      reduceDeleteEndpoint(op, out);
      return;
    case "define_api_server":
      reduceDefineApiServer(op, ctx, out);
      return;
    case "delete_api_server":
      reduceDeleteApiServer(op, out);
      return;
    case "define_variable":
      // ADR-214 Phase 1 — 프로젝트 변수 축 (collections 무변경)
      reduceDefineVariable(op, ctx, out);
      return;
    default: {
      op satisfies never;
      throw new DataChangeError("dataError.unknown");
    }
  }
}

export function reduceDataOps(
  collections: ReadonlyMap<string, DataTable>,
  ops: readonly DataOp[],
  ctx: ReduceContext,
): ReduceResult {
  const out: ReduceResult = {
    collections: new Map(collections),
    applied: [],
    inverse: [],
    upserted: new Set(),
    deleted: new Set(),
    variables: new Map(ctx.variables ?? []),
    variablesUpserted: new Set(),
    variablesDeleted: new Set(),
    apiEndpoints: new Map(ctx.apiEndpoints ?? []),
    endpointsUpserted: new Set(),
    endpointsDeleted: new Set(),
    apiServers: new Map(ctx.apiServers ?? []),
    serversUpserted: new Set(),
    serversDeleted: new Set(),
  };
  for (const op of ops) reduceOne(out.collections, op, ctx, out);
  return out;
}

// ============================================
// Store action
// ============================================

// ============================================
// bind_element — the catalog document's bindings (ADR-213 Phase 2 · ADR-248 4e-5)
// ============================================

export type BindElementOp = Extract<DataOp, { op: "bind_element" }>;

/** 사람 UI (`CollectionBinding`) 가 `props.dataBinding` 에 기록하는 것과 같은 형상. */
export interface DataTableBindingValue {
  source: "dataTable";
  collectionId: string;
  name: string;
  fieldMap?: BindElementOp["fieldMap"];
}

export interface DataBindingSnapshot {
  props?: unknown;
  extension?: unknown;
}

function isBindElementOp(op: DataOp): op is BindElementOp {
  return op.op === "bind_element";
}

/** collection 축 / 문서 축 분리 — 순서는 각 축 안에서만 보존한다. */
function partitionDataOps(ops: readonly DataOp[]): {
  collectionOps: DataOp[];
  bindingOps: BindElementOp[];
} {
  const collectionOps: DataOp[] = [];
  const bindingOps: BindElementOp[] = [];
  for (const op of ops) {
    if (isBindElementOp(op)) bindingOps.push(op);
    else collectionOps.push(op);
  }
  return { collectionOps, bindingOps };
}

function toBinding(
  op: BindElementOp,
  collections: Map<string, DataTable>,
): DataTableBindingValue | null {
  if (op.collectionId === null) return null;
  const collection = collections.get(op.collectionId);
  return {
    source: "dataTable",
    collectionId: op.collectionId,
    name: collection?.name ?? op.collectionId,
    ...(op.fieldMap ? { fieldMap: op.fieldMap } : {}),
  };
}

/** 스냅샷 동치 — 직렬화 비교. `undefined` 키와 부재는 같다 (JSON 이 둘 다 지운다). */
function isSameBindingSnapshot(
  a: DataBindingSnapshot,
  b: DataBindingSnapshot,
): boolean {
  return (
    JSON.stringify(a.props ?? null) === JSON.stringify(b.props ?? null) &&
    JSON.stringify(a.extension ?? null) === JSON.stringify(b.extension ?? null)
  );
}

// ============================================
// ADR-286 — the definitions are catalog document entries
// ============================================

export interface ApplyDataChangeOptions {
  projectId?: string;
  /**
   * ADR-013 연결 모드 — `bind_element` 를 쓰기 직전, 요소의 현재 바인딩 스냅샷이 여기 적힌
   * 것과 같아야 한다 (직렬화 비교 · `undefined` 와 부재는 같다). 다르면 그 사이 사용자가
   * 바인딩을 바꾼 것이라 `DataChangeError` 로 중단한다 (아무것도 쓰지 않는다).
   */
  expectBindings?: Readonly<Record<string, DataBindingSnapshot>>;
  /**
   * Document commands (catalog `CatalogCommand`s) that go in the same step — quick connect's
   * columns and binding, a legacy variable's move onto its page. One history entry, one save.
   */
  document?: readonly unknown[];
  /**
   * ADR-355 — makes the change again from the document as it is now. A change that waited for the
   * formula engine is not run on a document edited meanwhile (`set_cell` names a row by its number);
   * with this it is made anew and applied in the same turn, without it the change is refused.
   */
  rebuild?: () => {
    change: DataChange;
    document?: readonly unknown[];
  };
}

export interface ApplyDataChangeResult {
  applied: DataOp[];
  inverse: DataOp[];
  /** 영향 collection id (upsert + delete). */
  collectionIds: string[];
  /** ADR-214 — 영향 프로젝트 변수 id (upsert + delete). */
  variableIds: string[];
  /** ADR-213 Phase 4 — 영향 API endpoint id (upsert + delete). */
  endpointIds: string[];
}

/** A data change's history label source (the History panel's data labels). */
export interface DataChangeHistoryPayload {
  change: { ops: DataOp[]; origin: DataChangeOrigin; label?: string };
  inverse: DataOp[];
}

/** One data step: the definitions written · removed, the element bindings, document commands. */
export interface DataDefinitionWrite {
  collections?: readonly DataTable[];
  collectionsDeleted?: readonly string[];
  variables?: readonly Variable[];
  variablesDeleted?: readonly string[];
  endpoints?: readonly ApiEndpoint[];
  endpointsDeleted?: readonly string[];
  servers?: readonly ApiServer[];
  serversDeleted?: readonly string[];
  bindings?: readonly {
    elementId: string;
    binding: DataTableBindingValue | null;
  }[];
  document?: readonly unknown[];
  /** Names the history entry. */
  payload: DataChangeHistoryPayload;
}

/**
 * ADR-286 Decision 2 — where the data store writes: the open catalog workspace (one command → one
 * history step · one save · the project file's document). It reads element bindings for
 * `bind_element` checks and the document's page · element variable names (ADR-214 HC5). The store
 * is a projection of the document (`bindCatalogDataStore`); the sink brings it up to date in the
 * same call.
 */
export interface DataDefinitionSink {
  hasElement(elementId: string): boolean;
  readBinding(elementId: string): DataBindingSnapshot | null;
  documentVariableNames(): ReadonlySet<string>;
  /** ADR-355 — the document written to and its revision: a change that waited compares them. */
  target(): { readonly projectId: string; readonly revision: number };
  commit(write: DataDefinitionWrite): void;
}

let dataDefinitionSink: DataDefinitionSink | null = null;
export function setDataDefinitionSink(sink: DataDefinitionSink | null): void {
  dataDefinitionSink = sink;
}
function requireSink(op?: DataOp): DataDefinitionSink {
  if (!dataDefinitionSink) throw new DataChangeError("dataError.noProject", op);
  return dataDefinitionSink;
}

/**
 * A definition write that is not a `DataChange` op (an endpoint's server run · timeout, a
 * variable's validation): one document step like any other (history · save).
 */
export function commitDataDefinitions(write: DataDefinitionWrite): void {
  requireSink().commit(write);
}

/**
 * 적용 순서: 검증 · 파급 (순수 reduce) → 바인딩 검증 → 문서 명령 하나 (정의 + 바인딩 + 함께 오는
 * 문서 명령) → store 투영. 검증 실패는 아무것도 바꾸지 않는다 (all-or-nothing — 한 transaction).
 */
export const createApplyDataChangeAction = (_set: SetState, get: GetState) => {
  const applyNow = (
    change: DataChange,
    options: ApplyDataChangeOptions,
  ): ApplyDataChangeResult => {
    const sink = requireSink(change.ops[0]);
    const before = get().collections;
    const projectId =
      options.projectId ??
      (get() as { currentProjectId?: string | null }).currentProjectId ??
      undefined;
    const { collectionOps, bindingOps } = partitionDataOps(change.ops);
    const touchesVariables = collectionOps.some(
      (op) => op.op === "define_variable",
    );
    const result = reduceDataOps(before, collectionOps, {
      projectId,
      variables: get().variables,
      apiEndpoints: get().apiEndpoints,
      apiServers: get().apiServers,
      readsRedacted: change.origin === "ai" || change.origin === "agent",
      // ADR-214 HC5 — 문서 안 페이지/요소 state 이름은 프로젝트 변수로 못 쓴다.
      ...(touchesVariables
        ? { documentVariableNames: sink.documentVariableNames() }
        : {}),
    });
    for (const op of bindingOps) {
      if (op.restore) throw new DataChangeError("dataError.bindingRestore", op);
      if (!sink.hasElement(op.elementId))
        throw new DataChangeError("dataError.elementMissing", op, {
          id: op.elementId,
        });
      if (op.collectionId !== null && !result.collections.has(op.collectionId))
        throw new DataChangeError("dataError.collectionMissing", op, {
          id: op.collectionId,
        });
      const expected = options.expectBindings?.[op.elementId];
      if (expected) {
        const current = sink.readBinding(op.elementId);
        if (!current || !isSameBindingSnapshot(current, expected))
          throw new DataChangeError("dataError.bindingChanged", op, {
            id: op.elementId,
          });
      }
    }
    const applied: DataOp[] = [...result.applied, ...bindingOps];
    const stamp = {
      origin: change.origin,
      ...(change.label !== undefined ? { label: change.label } : {}),
    };
    sink.commit({
      collections: [...result.upserted].map((id) =>
        result.collections.get(id)!,
      ),
      collectionsDeleted: [...result.deleted],
      variables: [...result.variablesUpserted].map((id) =>
        findVariableById(result.variables, id)!,
      ),
      variablesDeleted: [...result.variablesDeleted],
      endpoints: [...result.endpointsUpserted].map((id) =>
        findEndpointById(result.apiEndpoints, id)!,
      ),
      endpointsDeleted: [...result.endpointsDeleted],
      servers: [...result.apiServers.values()].filter((server) =>
        result.serversUpserted.has(server.id),
      ),
      serversDeleted: [...result.serversDeleted],
      bindings: bindingOps.map((op) => ({
        elementId: op.elementId,
        binding: toBinding(op, result.collections),
      })),
      ...(options.document ? { document: options.document } : {}),
      payload: { change: { ops: applied, ...stamp }, inverse: result.inverse },
    });
    return {
      applied,
      inverse: result.inverse,
      collectionIds: [...result.upserted, ...result.deleted],
      variableIds: [...result.variablesUpserted, ...result.variablesDeleted],
      endpointIds: [...result.endpointsUpserted, ...result.endpointsDeleted],
    };
  };
  /**
   * Whether the definitions after this change are judged only with the formula engine (an aggregate
   * over a computed field) while it is not loaded — the document would refuse them.
   */
  const waitsForEngine = (change: DataChange): boolean => {
    if (formulaRuntimeSync()) return false;
    const { collectionOps } = partitionDataOps(change.ops);
    // (Only a computed field makes a definition need it: without one nothing is reduced twice.)
    const computed = (field: object | undefined) =>
      typeof (field as { formula?: unknown } | undefined)?.formula === "string";
    if (
      !collectionOps.some(
        (op) =>
          (op.op === "create_collection" && op.schema.some(computed)) ||
          (op.op === "add_field" && computed(op.field)) ||
          (op.op === "update_field" && computed(op.patch)),
      ) &&
      ![...get().collections.values()].some((item) =>
        item.schema.some(computed),
      )
    )
      return false;
    const { collections } = reduceDataOps(get().collections, collectionOps, {
      // (Only the definitions are read of this reduce — nothing of it is written.)
      projectId: "unwritten",
      variables: get().variables,
      apiEndpoints: get().apiEndpoints,
      apiServers: get().apiServers,
    });
    return derivedCheckNeedsEngine([...collections.values()]);
  };
  /**
   * ADR-355 — the change waits for the engine, then goes to the document it was made for or nowhere.
   * The sink is one global: another project may be open by now, whatever `projectId` the change
   * carries. The comparison and the write are one turn — no await between them.
   */
  const applyAfterEngine = async (
    change: DataChange,
    options: ApplyDataChangeOptions,
  ): Promise<ApplyDataChangeResult> => {
    const sink = requireSink(change.ops[0]);
    const before = sink.target();
    try {
      await loadFormulaEngine();
    } catch {
      throw new DataChangeError("dataError.engineLoad", change.ops[0]);
    }
    const now = dataDefinitionSink === sink ? sink.target() : undefined;
    if (now?.projectId !== before.projectId)
      throw new DataChangeError("dataError.projectSwitched", change.ops[0]);
    if (now.revision === before.revision) return applyNow(change, options);
    if (!options.rebuild)
      throw new DataChangeError("dataError.documentEdited", change.ops[0]);
    const { change: rebuilt, document } = options.rebuild();
    return applyNow(rebuilt, { ...options, document });
  };
  return (
    change: DataChange,
    options: ApplyDataChangeOptions = {},
  ): Promise<ApplyDataChangeResult> => {
    try {
      if (dataDefinitionSink && waitsForEngine(change))
        return applyAfterEngine(change, options);
      return Promise.resolve(applyNow(change, options));
    } catch (error) {
      return Promise.reject(error);
    }
  };
};
