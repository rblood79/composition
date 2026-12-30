import type {
  CatalogFieldLimit,
  CatalogFieldLimitPart,
  CatalogFieldRollup,
  CollectionPeriod,
} from "../../../../../packages/shared/src/catalog/document/types";
import type {
  DataChange,
  DataOp,
  ExecutionPolicy,
  VariableMigrationStatus,
  VariableOwner,
} from "@composition/shared";
import type { EndpointQuerySerialization } from "../../../../../packages/shared/src/collections/view/serialize";
import type { EndpointAuth } from "../../../../../packages/shared/src/catalog/document/types";
import type { FieldEncoding } from "../../../../../packages/shared/src/collections/intake/encoding";
import type {
  CollectionSaveSettings,
  FieldAggregate,
  FieldOption,
  FieldRole,
  FieldUnit,
  FieldVisibility,
  NumberFormatValue,
} from "../../../../../packages/shared/src/catalog/document/types";

export type { ExecutionPolicy } from "@composition/shared";

/**
 * Data Panel System Type Definitions
 *
 * DataTable = 스키마 + Mock 데이터 + 런타임 데이터
 * ApiEndpoint = 외부 API 연결 설정 + 응답 매핑
 * Variable = 앱 전역/페이지 상태 관리
 */

// ============================================
// DataTable (데이터 테이블)
// ============================================

/**
 * 데이터 필드 타입 — 변수와 같은 타입 (사용자 결정 2026-10-29 「공통 타입으로 맞춰」): `date` 는 ISO
 * 글자 (모양이 정밀도 — 날짜 · 날짜+시각 · 시각), `object` · `array` 는 화면에서 JSON 하나.
 * 이메일 · URL · 이미지는 타입이 아니라 `string` 의 `format`. `reference` 는 표 전용.
 */
export type DataFieldType =
  | "string"
  | "number"
  | "boolean"
  | "date"
  | "array"
  | "object"
  /** ADR-284 — a key of another collection's row (`DataField.reference`). */
  | "reference"
  /** ADR-337 사용자 결정 4 — a page id (its `name` · `route` read beside it). */
  | "page";

/** A `string` field's kind — its input (an email · a URL keyboard, an image preview). */
export type DataFieldFormat = "email" | "url" | "image";

/**
 * 데이터 필드 정의
 */
export interface DataField {
  semantic?: { name: string; version?: string; source?: string };
  sharedDefinition?: { collectionId: string; fieldId: string };
  /**
   * v2.1 (ADR-152): 안정 참조 — `{#id}` 템플릿 저장형 · fieldMap · 차트 시리즈가
   * 참조. store 진입 경계 (`normalizeCollection`) 가 부여하고 id 없던 collection 은
   * hydrate 직후 1회 write-back. rename 은 `key` 만 바꾼다.
   */
  id?: string;

  /** 필드 키 (예: "id", "name", "email") — 행 key · 표시 이름 */
  key: string;

  /** 필드 타입 */
  type: DataFieldType;

  /** `string` 필드의 종류 — 이메일 · URL · 이미지 (입력 상자 · 미리보기만 다르다) */
  format?: DataFieldFormat;

  /** UI 표시용 레이블 */
  label?: string;

  /** 필수 여부 */
  required?: boolean;

  /** 기본값 */
  defaultValue?: unknown;

  /** 중첩 스키마 (type이 "object" 또는 "array"인 경우) */
  children?: DataField[];

  /** ADR-284 — `type: "reference"`: the target collection and the field its key matches. */
  reference?: {
    collectionId: string;
    keyField: string;
    inverseLabel?: string;
    constraints?: import("../../../../../packages/shared/src/collections/relationConstraints").RelationConstraints;
    /** ADR-351 — set only on a reference to its own table: the column is a hierarchy. */
    hierarchy?: import("../../../../../packages/shared/src/collections/fieldReference").FieldHierarchy;
  };
  /** ADR-343 — a related-rows aggregate (derived: never stored, read as a cell). */
  rollup?: CatalogFieldRollup;
  /** ADR-343 Decision 8 — the limits of a value field · the part of them a derived field gives. */
  limit?: CatalogFieldLimit;
  limitPart?: CatalogFieldLimitPart;
  /** ADR-343 Decision 8 — `false` = no 「참고」 mark on the running screen. */
  referenceMark?: false;

  /** ADR-313 — how the source carries this field in JSON (rows keep the type's canonical value). */
  encoding?: FieldEncoding;

  /** ADR-291 — a computed field: its json-formula expression over field ids (`type` = the result type). */
  formula?: string;

  /** ADR-341 — the field's meaning (`CatalogDataField` — the document validation checks it). */
  options?: FieldOption[];
  numberFormat?: NumberFormatValue;
  unit?: FieldUnit;
  aggregate?: FieldAggregate;
  role?: FieldRole;
  visibility?: FieldVisibility;
  filterable?: boolean;
  titleField?: string;
}

/**
 * DataTable 타입 (collections 테이블)
 */
export interface DataTable {
  id: string;
  name: string; // "users", "products"
  project_id: string;

  /** 설명 */
  description?: string;

  /** 스키마 정의 */
  schema: DataField[];

  /** Mock 데이터 (개발용) */
  mockData: Record<string, unknown>[];

  /** 런타임 데이터 (API 응답 저장) - 메모리에만 존재, DB에 저장 안함 */
  runtimeData?: Record<string, unknown>[];

  /** true면 mockData 사용, false면 API 결과 사용 */
  useMockData: boolean;

  /** ADR-313 — the key field's id (a row's item key). */
  keyField?: string;

  /** ADR-341 — the field (its id) that names a row. */
  titleField?: string;

  /** ADR-343 — the periods the rows carry (start · end fields read as one span). */
  periods?: CollectionPeriod[];
  actions?: import("../../../../../packages/shared/src/collections/businessAction").BusinessAction[];

  /** ADR-218 — 실행 정책. 미설정 = manual (BC read 호환). */
  executionPolicy?: ExecutionPolicy;

  /**
   * ADR-324 — 「모아서 저장」 (the document's `CollectionEntry.save`, written by the
   * `setCollectionSave` command — no DataChange op). Kept so a data edit writes it back.
   */
  save?: CollectionSaveSettings;

  /**
   * ADR-337 — the Pages system collection: `mockData` are the projected page rows (system values
   * read from the pages); a write keeps only the user's column values (`toCollectionEntry`).
   */
  system?: "pages";

  created_at?: string;
  updated_at?: string;
}

/**
 * DataTable 생성용 타입
 */
export type DataTableCreate = Pick<DataTable, "name" | "project_id"> & {
  schema?: DataField[];
  mockData?: Record<string, unknown>[];
  useMockData?: boolean;
  /** ADR-313 — the key field's id (a field of `schema`). */
  keyField?: string;
  /** ADR-341 — the title field's id (a field of `schema`). */
  titleField?: string;
  /** ADR-343 — the periods. */
  periods?: CollectionPeriod[];
  actions?: import("../../../../../packages/shared/src/collections/businessAction").BusinessAction[];
};

/**
 * DataTable 업데이트용 타입
 */
export type DataTableUpdate = Partial<
  Pick<
    DataTable,
    | "name"
    | "schema"
    | "mockData"
    | "runtimeData"
    | "useMockData"
    | "executionPolicy"
  >
> & {
  /** ADR-341 — the title field's id; `null` = back to the guess. */
  titleField?: string | null;
  /** ADR-343 — the periods; `null` clears them. */
  periods?: CollectionPeriod[] | null;
  actions?:
    | import("../../../../../packages/shared/src/collections/businessAction").BusinessAction[]
    | null;
};

// ============================================
// API Endpoint (API 엔드포인트)
// ============================================

/**
 * HTTP 메서드 타입
 */
export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";

/**
 * API 헤더
 */
export interface ApiHeader {
  key: string;
  value: string; // 변수 포함 가능: "Bearer {{authToken}}"
  enabled: boolean;
}

/**
 * API 파라미터
 */
export interface ApiParam {
  key: string;
  value: string; // 변수 포함 가능: "{{searchQuery}}"
  type: "string" | "number" | "boolean";
  required: boolean;
}

/**
 * 페이지네이션 설정
 */
export interface PaginationConfig {
  type: "offset" | "cursor" | "page";
  totalPath?: string; // "meta.total"
  nextCursorPath?: string; // "meta.nextCursor"
}

/**
 * 응답 매핑 설정
 */
export interface ResponseMapping {
  /** JSON Path to data array/object (예: "data", "response.items", "results") */
  dataPath: string;

  /** 페이지네이션 설정 (선택적) */
  pagination?: PaginationConfig;

  /**
   * `useAsyncList` pagination — where the response holds the next `cursor` (the Preview session's
   * `loadMore`; `{{ cursor }}` in the query takes it, a URL cursor is fetched as is).
   */
  cursorPath?: string;

  /**
   * `useAsyncList` load `selectedKeys` — where the response holds the keys the components showing
   * the collection select (an array, or `"all"`; the Preview session's load).
   */
  selectedKeysPath?: string;

  /**
   * ADR-284 Decision 3 — where the response holds the query's whole count (`meta.total`);
   * `pagination.totalPath` is read when this is absent.
   */
  totalPath?: string;

  /**
   * S2 Form `validationErrors` — where a submit's response holds its field errors (each field
   * `name` → a message or messages); the Preview session's `callEndpoint`.
   */
  errorsPath?: string;

  /**
   * ADR-322 Phase 6 (사용자 결정 4) — the endpoint declares item keys unique across the hierarchy
   * (a Cascader then loads its levels one by one with `{{ parentKey }}`).
   */
  keysUnique?: boolean;

  /**
   * ADR-342 Decision 6 — `suffix` paging by number: where the response says it is the last page
   * (`true` = no next) · that there is a next one (`false` = none). Neither: a full page has a next.
   */
  lastPath?: string;
  hasNextPath?: string;

  /** ADR-342 Decision 5 — where the response carries a totals row (by Column key). */
  totalsPath?: string;

  /** ADR-342 Decision 7 — where the response carries the server's own clock. */
  serverTimePath?: string;

  /** ADR-342 Decision 4 — where a hierarchy's top answer holds the whole row count (every level). */
  treeCountPath?: string;
}

/**
 * Body 타입
 */
export type BodyType = "json" | "form-data" | "x-www-form-urlencoded" | "none";

/**
 * 실행 모드 (클라이언트 vs 서버)
 */
export type ExecutionMode = "client" | "server";

/**
 * 서버 실행 설정 (API 키 보호용)
 */
export interface ServerConfig {
  /** 서버 측 실행 함수(엔드포인트) 이름 — 서버 실행 모드 전용 */
  edgeFunctionName: string;

  /** Vault 시크릿 매핑 */
  secretMappings?: {
    headerKey: string; // 예: "Authorization"
    vaultKey: string; // 예: "STRIPE_SECRET_KEY"
    format?: string; // 예: "Bearer {value}"
  }[];

  /** 응답 필터링 */
  responseFilter?: {
    removeFields?: string[];
    allowFields?: string[];
  };
}

/** ADR-356 — an API server of the document (`ApiServerEntry`) as the store's readers take it. */
export interface ApiServer {
  id: string;
  /** The environment file's name of it — one per project. */
  key: string;
  name: string;
  baseUrl: string;
  credentials: "same-origin" | "include";
}

/**
 * API Endpoint 타입 (api_endpoints 테이블)
 */
export interface ApiEndpoint {
  id: string;
  name: string; // "getUsers", "createUser"
  project_id: string;

  /** 설명 */
  description?: string;

  // Request Configuration
  method: HttpMethod;
  /** Its API server (ADR-356). */
  serverId: string;
  /** … as the project has it now — a projection, never written with the endpoint. */
  server: ApiServer;
  path: string; // "/users" or "/users/{{userId}}"

  // Headers
  headers: ApiHeader[];

  // Query Parameters (GET)
  queryParams: ApiParam[];

  // Body (POST, PUT, PATCH)
  bodyType: BodyType;
  bodyTemplate?: string; // JSON template with variables

  // Response Handling
  responseMapping: ResponseMapping;

  /**
   * ADR-284 Decision 6 — how the data views reading the target collection go into the request
   * (`suffix` query parameters · `body` JSON · `none` = local only); absent = `none`.
   */
  querySerialization?: EndpointQuerySerialization;

  /**
   * The preset the Auth tab set: which header · query entry is the credential's (vault name only).
   * Absent = never set there — the tab reads the request (`authPresetOf`).
   */
  auth?: EndpointAuth;

  // Target DataTable
  /** v2.1 (ADR-152): 안정 참조 — sink 는 id 우선, `targetCollection` (이름) fallback */
  targetCollectionId?: string;
  targetCollection?: string; // DataTable name to populate (v1 잔존 · 표시용)

  // Server-side Execution (API key protection)
  executionMode: ExecutionMode;
  serverConfig?: ServerConfig;

  // Settings
  timeout?: number; // ms, default 30000
  retryCount?: number; // default 0
  /** ADR-201 Phase 4 — preview FileUpload 전송 dry-run (미지정/true = 시뮬레이션, false = 실전송) */
  uploadDryRun?: boolean;

  created_at?: string;
  updated_at?: string;
}

/**
 * ApiEndpoint 생성용 타입
 */
export type ApiEndpointCreate = Pick<
  ApiEndpoint,
  "name" | "project_id" | "method" | "serverId" | "path"
> & {
  headers?: ApiHeader[];
  queryParams?: ApiParam[];
  bodyType?: BodyType;
  bodyTemplate?: string;
  responseMapping?: ResponseMapping;
  targetCollectionId?: string;
  targetCollection?: string;
  executionMode?: ExecutionMode;
  serverConfig?: ServerConfig;
  timeout?: number;
  retryCount?: number;
};

/**
 * ApiEndpoint 업데이트용 타입
 */
export type ApiEndpointUpdate = Partial<
  Omit<
    ApiEndpoint,
    "id" | "project_id" | "server" | "created_at" | "updated_at"
  >
>;

// ============================================
// Variable (전역 변수)
//
// 도메인 경계 (ADR-143): 본 `Variable` 타입 / `variables` IndexedDB store 는
// 앱 런타임 상태(`authToken` / `currentUser` 류 — app-logic 도메인)다.
// catalog 문서의 theme/tokens (D3 시각 design token — ADR-143 으로
// `variables` → `tokens` 정명)와 단어가 겹치지만 **별개 도메인**이며 서로
// 참조·통합하지 않는다. 시각 토큰은 `catalog-style.types.ts` 의
// `TokensSnapshot` 참조.
// ============================================

/**
 * 변수 타입
 */
export type VariableType =
  | "string"
  | "number"
  | "boolean"
  | "date"
  | "object"
  | "array"
  | "selectionKeys"
  | "autoFocus";

/**
 * 변수 스코프
 */
export type VariableScope = "global" | "page" | "component";

/**
 * Variable 유효성 검사 규칙
 */
export interface VariableValidation {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  min?: number;
  max?: number;
  schema?: string; // JSON Schema for object/array types
}

/**
 * Variable 타입 (variables 테이블)
 */
export interface Variable {
  id: string;
  name: string; // "authToken", "currentUser", "theme"
  project_id: string;

  type: VariableType;
  defaultValue?: unknown;

  /** localStorage에 저장할지 */
  persist: boolean;

  /** 전역 또는 페이지 범위 */
  scope: VariableScope;

  /** scope가 "page"인 경우 페이지 ID */
  page_id?: string;

  /**
   * 소유자 (ADR-214 Phase 1, additive). 이 store 의 변수는 전부 프로젝트 저장이므로
   * 정상 값은 `{ kind: "project" }` 이고, `{ kind: "page" }` 는 `scope:"page" + page_id`
   * 구 데이터의 읽기 변환 결과다 (페이지 변수의 정본은 canonical 페이지 노드 `state`).
   * ADR-286: 문서 투영이 늘 `{ kind: "project" }` 를 채운다 (페이지 · 요소 변수는 문서의 상태 변수).
   * `scope` / `page_id` 는 하위 호환 (`isVariable` 가드 · 구 UI) 으로 남긴다.
   */
  owner?: VariableOwner;

  /**
   * HC3 — `scope:"component"` (및 `page` without `page_id`) 를 project 로 승격한 표식.
   * 인덱스 배지 · 로그가 읽는다. 조용한 변환 0.
   */
  migrationStatus?: VariableMigrationStatus;

  /** 유효성 검사 규칙 */
  validation?: VariableValidation;

  created_at?: string;
  updated_at?: string;
}

/**
 * Variable 생성용 타입
 */
export type VariableCreate = Pick<Variable, "name" | "project_id" | "type"> & {
  defaultValue?: unknown;
  persist?: boolean;
  scope?: VariableScope;
  page_id?: string;
};

/**
 * Variable 업데이트용 타입
 */
export type VariableUpdate = Partial<
  Pick<
    Variable,
    | "name"
    | "type"
    | "defaultValue"
    | "persist"
    | "scope"
    | "page_id"
    | "validation"
  >
>;

// ============================================
// Store Types
// ============================================

/**
 * API endpoint 실행 스냅샷 — ADR-213 Phase 3 ("왜 실패했지?" 의 컨텍스트 원천).
 *
 * `executeApiEndpoint` 가 성공 · 실패 모두 endpoint 당 **마지막 1건** 을 남긴다 (세션 전용 ·
 * 저장 안 함). 값은 **원문** 이다 — AI 가 읽는 경로 (`explain_request_failure` ·
 * `list/get_api_endpoint` lastRun) 는 공유 redactor 를 지난 뒤에만 provider 로 나간다 (HC5).
 */
export interface ApiRunRecord {
  runId: string;
  endpointId: string;
  /** ISO — 요청 시작 시각 */
  startedAt: string;
  durationMs: number;
  ok: boolean;
  request: {
    method: HttpMethod;
    /** 변수 치환 · query 까지 붙은 최종 URL (proxy 경로 아님) */
    url: string;
    headers: Record<string, string>;
    bodyType: BodyType;
    body?: string;
  };
  /** fetch 가 응답을 받았을 때만 — 네트워크 오류 · timeout 은 `null` */
  response: {
    status: number;
    statusText: string;
    headers: Record<string, string>;
    /** 본문 앞부분 (`API_RUN_BODY_PREVIEW_MAX_BYTES`) — 실패 응답도 남긴다 */
    bodyPreview: string;
    bodyTruncated: boolean;
    bodyBytes: number;
  } | null;
  /** 실패 사유 (HTTP 상태 · 네트워크 · timeout · JSON 파싱) */
  error?: string;
}

/**
 * Data Store State
 */
export interface DataStoreState {
  /** 프로젝트의 모든 DataTable */
  collections: Map<string, DataTable>;

  /** 프로젝트의 모든 API Endpoint */
  apiEndpoints: Map<string, ApiEndpoint>;

  /** ADR-356 — the project's API servers, by key. */
  apiServers: Map<string, ApiServer>;

  /** 프로젝트의 모든 Variable */
  variables: Map<string, Variable>;

  /**
   * ADR-286 — API 실행 결과 행 (collection id → rows). 문서가 아니다 (ADR-218 캐시) — 투영된
   * `DataTable.runtimeData` 로 합쳐 보인다.
   */
  runtimeRows: Map<string, Record<string, unknown>[]>;

  /**
   * ADR-350 Decision 7 — whether each collection's API rows are its whole answer (one run's end, or
   * 「Read all」). None = not known (the rows may be part of it). Not the document.
   */
  runtimeReads: Map<string, RuntimeRead>;

  /** 현재 로딩 중인 API ID 목록 */
  loadingApis: Set<string>;

  /** endpoint id → 마지막 실행 스냅샷 (ADR-213 Phase 3, 세션 전용) */
  apiRuns: Map<string, ApiRunRecord>;

  /** 에러 상태 */
  errors: Map<string, Error>;

  /** 로딩 상태 */
  isLoading: boolean;
}

/** ADR-350 Decision 7 — what is known of a collection's API rows being its whole answer. */
export interface RuntimeRead {
  complete: boolean;
  /** Why a 「Read all」 stopped short (the rows are kept, not known whole). */
  reason?:
    | "refused"
    | "incomplete"
    | "noProgress"
    | "cursorUnsendable"
    | "treeLevels"
    | "treeRequestCap"
    | "treeMismatch"
    | "treeUncounted"
    | "treeTopCollision"
    | "treeTemplateUndeclared"
    | "treeHierarchyUnmapped"
    | "unmapped"
    | "failed";
  /** A 「Read all」 is reading its pages. */
  reading?: boolean;
  /**
   * What the rows were read by (`runtimeReadBasis` — the endpoint's request · answer reading and the
   * table's fields): `complete` holds only while they are the same (an edit makes the rows unknown).
   */
  basis?: string;
}

/**
 * Data Store Actions
 */
export interface DataStoreActions {
  // DataTable CRUD
  createDataTable: (data: DataTableCreate) => Promise<DataTable>;
  updateCollection: (id: string, updates: DataTableUpdate) => Promise<void>;
  deleteCollection: (id: string) => Promise<void>;
  getDataTableData: (name: string) => Record<string, unknown>[];
  setRuntimeData: (name: string, data: Record<string, unknown>[]) => void;
  /** ADR-218 — runtimeData 캐시 hydration (collections·apiEndpoints 로드 후 1회). */
  hydrateRuntimeCache: (projectId: string) => Promise<void>;
  /** ADR-350 Decision 7 — 「Read all」: every page of the endpoint filling a collection. */
  readAllEndpoint: (collectionId: string) => Promise<void>;
  /**
   * ADR-152 §2-3 — 데이터 편집 단일 진입점. create/update/deleteCollection 은 이
   * 적용기의 wrapper 다. ADR-286: 한 번의 적용 = catalog 문서 명령 하나 (History · 저장).
   */
  applyDataChange: (
    change: DataChange,
    options?: {
      projectId?: string;
      /** ADR-286 — 같은 step 에 들어갈 문서 명령 (catalog `CatalogCommand`). */
      document?: readonly unknown[];
      /** ADR-013 — bind_element 쓰기 직전 대상 바인딩 스냅샷 대조 (다르면 중단·rollback). */
      expectBindings?: Readonly<
        Record<string, { props?: unknown; extension?: unknown }>
      >;
      /** ADR-355 — 엔진을 기다리는 동안 문서가 바뀌면 지금 문서로 변경을 다시 만든다 (없으면 거절). */
      rebuild?: () => { change: DataChange; document?: readonly unknown[] };
    },
  ) => Promise<{
    applied: DataOp[];
    inverse: DataOp[];
    collectionIds: string[];
    /** ADR-214 — 영향 프로젝트 변수 id */
    variableIds: string[];
    /** ADR-213 Phase 4 — 영향 API endpoint id */
    endpointIds: string[];
  }>;

  // ApiEndpoint CRUD
  createApiEndpoint: (data: ApiEndpointCreate) => Promise<ApiEndpoint>;
  updateApiEndpoint: (id: string, updates: ApiEndpointUpdate) => Promise<void>;
  deleteApiEndpoint: (id: string) => Promise<void>;
  executeApiEndpoint: (
    id: string,
    params?: Record<string, unknown>,
  ) => Promise<unknown>;

  // Variable CRUD
  createVariable: (data: VariableCreate) => Promise<Variable>;
  updateVariable: (id: string, updates: VariableUpdate) => Promise<void>;
  deleteVariable: (id: string) => Promise<void>;
  getVariableValue: (name: string) => unknown;
  setVariableValue: (name: string, value: unknown) => void;

  // Utilities
  clearErrors: () => void;
  reset: () => void;
}

// ============================================
// Type Guards
// ============================================

/**
 * Variable 타입 가드
 */
export function isVariable(obj: unknown): obj is Variable {
  return (
    typeof obj === "object" &&
    obj !== null &&
    "id" in obj &&
    "name" in obj &&
    "type" in obj &&
    "scope" in obj
  );
}
